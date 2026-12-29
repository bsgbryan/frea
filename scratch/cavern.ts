// Frea crystal study · Mira (ChatGPT) for Bryan Maynard.
import { Cuts, crystal_layout, crystal_source, family_view } from './gallery'
import cavern from '@/Athenaeum/shaders/Cavern.wgsl'

export const entrance = () => ({ x: 0, z: -2.2, yaw: 0, sides: 18, pitch: -Math.atan(.1), height: 1.32, flying: false })
export type Camera = ReturnType<typeof entrance>
export const population = 60
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(x,high))

const beds = arrangement()

// Conservative radial bounds for the four cuts, including leaning tips.
// Leave room for the near plane. Neither cut detail nor visibility is an input.
export function clear_ground(x: number, z: number) {
  if (Math.abs(x) > 2.55 || z < -4.4 || z > 18.4) return false
  for (let i = 0; i < beds.length; i += 8) {
    const dx = x-beds[i], dz = z-beds[i+2], radius = .7*beds[i+3]+.18
    if (dx*dx+dz*dz < radius*radius) return false
  }
  return true
}

export function walk(camera: Camera, forward: number, right: number, turn: number, tilt = 0, lift = 0) {
  const distance = Math.hypot(forward,right,lift)
  if (!Number.isFinite(distance) || !Number.isFinite(turn) || !Number.isFinite(tilt) || distance > .5)
    throw new Error('Invalid camera step')
  const yaw = (camera.yaw+turn) % (2*Math.PI)
  camera.yaw = yaw
  camera.pitch = clamp(camera.pitch+tilt,-1.4,1.4)
  if (!distance) return
  if (camera.flying) camera.height = clamp(camera.height+lift,.2,3.6)
  const steps = Math.ceil(distance/.05)
  const dx = (Math.sin(yaw)*forward + Math.cos(yaw)*right)/steps
  const dz = (Math.cos(yaw)*forward - Math.sin(yaw)*right)/steps
  for (let i = 0; i < steps; i++) {
    const x = clamp(camera.x+dx,-2.55,2.55)
    const z = clamp(camera.z+dz,-4.4,18.4)
    if (camera.flying || clear_ground(x,camera.z)) camera.x = x
    if (camera.flying || clear_ground(camera.x,z)) camera.z = z
  }
}

// Five stones per bed, two banks, six stations. IDs stay fixed when culled.
function arrangement(data = new Float32Array(population * 8)) {
  for (let id = 0; id < population; id++) {
    const bed = Math.floor(id / 5), stone = id % 5
    const bank = bed % 2 ? 1 : -1
    const x = bank * (2.29 + [0,-.57,.41,-.35,.21][stone] + .095*Math.cos(id*13))
    const z = .55 + Math.floor(bed / 2)*3.2 + [0,.34,.69,-.39,-.51][stone] + bank*.37
    const scale = [1.27,.62,.83,.40,.49][stone] * (1+.17*Math.sin(id*7.2))
    const at = id*8
    data[at] = x
    data[at+1] = -.035
    data[at+2] = z
    data[at+3] = scale
    data[at+4] = id*2.39
    data[at+5] = id+1
  }
  return data
}

export class Cavern {
  private readonly cuts: Cuts
  private readonly room: GPURenderPipeline
  private readonly stone: GPURenderPipeline
  private readonly rock: GPUBindGroup
  private readonly facets: GPUBindGroup
  private readonly camera: GPUBuffer
  private readonly instances: GPUBuffer
  private readonly depth: GPUTexture
  private readonly values = new Float32Array(8)
  private readonly origins: Float32Array<ArrayBuffer>
  private readonly indices = new Uint32Array(population)
  private readonly resident?: GPUBuffer
  private readonly commands?: GPUBuffer
  private readonly choose?: GPUComputePipeline
  private readonly selection?: GPUBindGroup
  private readonly formula?: GPUComputePipeline
  private readonly output?: GPUBindGroup

  private readonly packed = new Float32Array(population * 8)
  private readonly counts = new Uint32Array(4)
  private disposed = false

  constructor(private device: GPUDevice, private format: GPUTextureFormat, private strategy: 'pack' | 'index' | 'gpu' | 'regenerate' | 'formula' = 'pack') {
    this.origins = strategy === 'regenerate' ? new Float32Array(beds.length) : beds
    const indexed = strategy === 'index' || strategy === 'gpu' || strategy === 'formula'
    const module = device.createShaderModule({ code: crystal_source + '\n' + cavern })
    this.cuts = new Cuts(device,module)
    this.camera = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    this.instances = device.createBuffer({ size: indexed ? this.indices.byteLength : this.packed.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST | GPUBufferUsage.STORAGE })
    if (indexed) {
      this.resident = device.createBuffer({ size: beds.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
      if (strategy === 'formula') {
        this.formula = device.createComputePipeline({ layout:'auto', compute:{ module,entryPoint:'reconstruct' } })
        this.output = device.createBindGroup({ layout:this.formula.getBindGroupLayout(0),entries:[{ binding:7,resource:{ buffer:this.resident } }] })
      } else device.queue.writeBuffer(this.resident,0,beds)
    }
    this.depth = device.createTexture({ size: [1152,720], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT })
    const pipeline = (entryPoint: string, fragment: string, buffers: GPUVertexBufferLayout[]) =>
      device.createRenderPipeline({ layout: 'auto', vertex: { module, entryPoint, buffers },
        fragment: { module, entryPoint: fragment, targets: [{ format }] },
        depthStencil: { format: 'depth24plus', depthCompare: 'less', depthWriteEnabled: true } })
    this.room = pipeline('backdrop','grotto',[])
    this.stone = indexed ? pipeline('resident','ember',[crystal_layout,{ arrayStride: 4, stepMode: 'instance',
      attributes: [{ shaderLocation: 2, offset: 0, format: 'uint32' }] }]) : pipeline('mineral','ember',[crystal_layout, { arrayStride: 32, stepMode: 'instance', attributes: [
      { shaderLocation: 2, offset: 0, format: 'float32x4' }, { shaderLocation: 3, offset: 16, format: 'float32x4' },
    ] }])
    const camera = { binding: 3, resource: { buffer: this.camera } }
    this.rock = device.createBindGroup({ layout: this.room.getBindGroupLayout(0), entries: [camera] })
    const entries = [{ binding: 0, resource: { buffer: this.cuts.uniforms } }, camera]
    if (this.resident) entries.push({ binding: 4, resource: { buffer: this.resident } })
    this.facets = device.createBindGroup({ layout: this.stone.getBindGroupLayout(0), entries })
    if (strategy === 'gpu' || strategy === 'formula') {
      this.commands = device.createBuffer({ size: 64, usage: GPUBufferUsage.INDIRECT | GPUBufferUsage.STORAGE })
      this.choose = device.createComputePipeline({ layout:'auto', compute: { module, entryPoint:'choose' } })
      this.selection = device.createBindGroup({ layout:this.choose.getBindGroupLayout(0), entries: [
        ...entries,{ binding:5, resource:{ buffer:this.instances } },{ binding:6, resource:{ buffer:this.commands } },
      ] })
    }
  }

  draw(target: GPUTexture, camera: Camera, inspect = false, cull = true) {
    if (this.disposed) throw new Error('Cavern disposed')
    const { x,z,yaw,sides } = camera
    const { pitch, height } = camera
    if (![x,z,yaw,pitch,height].every(Number.isFinite) || Math.abs(x) > 2.55 || z < -4.4 || z > 18.4 ||
        Math.abs(pitch) > 1.4 || height < .2 || height > 3.6 || Math.abs(yaw) > 2*Math.PI || ![6,12,18].includes(sides))
      throw new Error('Invalid cavern view')
    if (target.width !== 1152 || target.height !== 720 || target.format !== this.format) throw new Error('Invalid cavern target')
    if (this.choose && !cull) throw new Error('Use packed reference for exhaustive drawing')
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    const encoder = this.device.createCommandEncoder()
    const cuts = this.cuts.prepare(encoder,{ ...family_view(), sides })
    const c = Math.cos(pitch), s = Math.sin(pitch)
    this.values.set([x,z,yaw,Number(inspect),height,c,s])
    this.device.queue.writeBuffer(this.camera,0,this.values)
    let submitted = 0
    this.counts.fill(0)
    if (this.strategy === 'regenerate') arrangement(this.origins)
    if (this.choose && this.selection) {

      const compute = encoder.beginComputePass()
      if (this.formula && this.output) {
        compute.setPipeline(this.formula)
        compute.setBindGroup(0,this.output)
        compute.dispatchWorkgroups(1)
      }
      compute.setPipeline(this.choose)
      compute.setBindGroup(0,this.selection)
      compute.dispatchWorkgroups(1)
      compute.end()
    } else for (let family = 0; family < 4; family++) {
      for (let i = family*8; i < this.origins.length; i += 32) {
        const dx = this.origins[i]-x, dz = this.origins[i+2]-z
        const lateral = dx*cos-dz*sin, forward = dx*sin+dz*cos
        // Enclose each whole cut (including its leaning tip) in a sphere.
        // Rotate the sphere center into camera space before testing side planes.
        const radius = this.origins[i+3]*1.5
        const depth = forward*c+s*(this.origins[i+3]-.035-height)
        if (cull && .875*Math.abs(lateral)-depth > radius*Math.hypot(1,.875)) continue
        if (this.resident) this.indices[submitted] = i/8
        else for (let k = 0; k < 8; k++) this.packed[submitted*8+k] = this.origins[i+k]
        this.counts[family]++
        submitted++
      }
    }
    const bytes = submitted*(this.resident ? 4 : 32)
    if (submitted) this.device.queue.writeBuffer(this.instances,0,this.resident ? this.indices : this.packed,0,bytes/4)
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: target.createView(), loadOp: 'clear', storeOp: 'store' }],
      depthStencilAttachment: { view: this.depth.createView(), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'discard' } })
    pass.setPipeline(this.room)
    pass.setBindGroup(0,this.rock)
    pass.draw(3)
    pass.setPipeline(this.stone)
    pass.setBindGroup(0,this.facets)
    pass.setVertexBuffer(1,this.instances)
    let first = 0
    for (let i = 0; i < 4; i++) {
      if (this.commands) {
        pass.setVertexBuffer(0,this.cuts.mesh(i))
        pass.setVertexBuffer(1,this.instances,i*15*4,15*4)
        pass.drawIndirect(this.commands,i*16)
        continue
      }
      if (!this.counts[i]) continue
      pass.setVertexBuffer(0,this.cuts.mesh(i))
      pass.draw(sides*27,this.counts[i],0,first)
      first += this.counts[i]
    }
    pass.end()
    this.device.queue.submit([encoder.finish()])

    return { submitted: this.commands ? null : submitted, rebuilt: cuts.rebuilt, uploaded: 32 + cuts.uploaded + bytes }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.cuts.dispose()
    this.camera.destroy()
    this.commands?.destroy()
    this.resident?.destroy()
    this.instances.destroy()
    this.depth.destroy()
  }
}

// Alpha stores the winning instance only in a separate, explicitly requested pass.
export async function snapshot(device: GPUDevice, scene: Cavern, camera: Camera, cull = true) {
  const texture = device.createTexture({ size: [1152,720], format: navigator.gpu.getPreferredCanvasFormat(),
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
  const buffer = device.createBuffer({ size: 1152*720*4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
  try {
    const result = scene.draw(texture,camera,true,cull)
    const encoder = device.createCommandEncoder()
    encoder.copyTextureToBuffer({ texture },{ buffer, bytesPerRow: 4608 },[1152,720])
    device.queue.submit([encoder.finish()])
    await buffer.mapAsync(GPUMapMode.READ)
    const pixels = new Uint8ClampedArray(buffer.getMappedRange()).slice()
    const coverage = new Uint32Array(population+1)
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] > population) throw new Error('Invalid cavern ID')
      coverage[pixels[i]]++
    }
    return { ...result, coverage, pixels }
  } finally {
    buffer.destroy()
    texture.destroy()
  }
}

async function mount(canvas: HTMLCanvasElement, status: HTMLOutputElement) {
  const detail = document.querySelector('#detail')
  const inspect = document.querySelector('#inspect')
  const counts = document.querySelector('#counts')
  if (!(detail instanceof HTMLSelectElement && inspect instanceof HTMLButtonElement && counts)) throw new Error('Missing cavern controls')
  status.textContent = 'Starting WebGPU: requesting an adapter…'
  const context = canvas.getContext('webgpu')
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter || !context) throw new Error('Use a WebGPU browser in a secure context.')
  status.textContent = 'Starting WebGPU: requesting a device…'
  const device = await adapter.requestDevice()
  status.textContent = 'Starting cavern: preparing the first frame…'
  const lifetime = new AbortController()
  const options = { signal: lifetime.signal }
  let scene: Cavern | undefined
  let frame = 0, revision = 0
  let camera = entrance()
  const stop = () => {
    if (lifetime.signal.aborted) return
    lifetime.abort()
    cancelAnimationFrame(frame)
    scene?.dispose()
    context.unconfigure()
    device.destroy()
  }
  const fail = () => {
    if (lifetime.signal.aborted) return
    status.textContent = 'WebGPU interrupted. Reload to retry.'
    stop()
  }
  window.addEventListener('pagehide',stop,options)
  device.addEventListener('uncapturederror',fail,options)
  void device.lost.then(fail)
  try {
    const format = navigator.gpu.getPreferredCanvasFormat()
    context.configure({ device,format })
    scene = new Cavern(device,format)
    const mode = document.querySelector('#mode'), speed = document.querySelector('#speed')
    const results = document.querySelector('#results')
    if (!(mode instanceof HTMLSelectElement && speed instanceof HTMLSelectElement && results instanceof HTMLElement)) throw new Error('Missing camera controls')
    const held = new Set<string>()
    const axis = (a: string,b: string) => Number(held.has(a))-Number(held.has(b))
    let last = 0, inspecting = false, busy = false, dirty = false
    let page = 0, summary = ''
    const lines: string[] = []
    const show = (delta: number) => {
      page = clamp(page+delta,0,Math.max(0,lines.length-1))
      counts.textContent = `${summary} · ${lines[page] ?? 'No visible stones'}`
      results.hidden = false
    }
    document.querySelector('#prev')?.addEventListener('click', () => show(-1),options)
    document.querySelector('#next')?.addEventListener('click', () => show(1),options)
    const request = () => {
      revision++
      counts.textContent = ''
      results.hidden = true
      if (busy) { dirty = true; return }
      if (frame || lifetime.signal.aborted) return
      inspect.disabled = true
      frame = requestAnimationFrame(now => {
        frame = 0
        inspect.disabled = inspecting
        if (!scene) return
        try {
          if (held.size) {
            const dt = clamp((now-last)/1000,0,.06)
            last = now
            const f = axis('w','s'), r = axis('d','a'), u = camera.flying ? axis('e','q') : 0
            const scale = Number(speed.value)*dt/Math.max(1,Math.hypot(f,r,u))
            walk(camera,f*scale,r*scale,axis('arrowright','arrowleft')*dt*1.8,axis('arrowup','arrowdown')*dt*1.5,u*scale)
          }
          const result = scene.draw(context.getCurrentTexture(),camera)
          if (result.submitted === null) throw new Error('Missing CPU count')
          busy = true
          void device.queue.onSubmittedWorkDone().then(() => {
            busy = false
            if (held.size || dirty) request()
            dirty = false
          },fail)
          status.textContent = `Analytic · 4 shared cuts · ${result.rebuilt} rebuilt · ${result.submitted} of 60 submitted · ${(population-result.submitted)*camera.sides*9} triangles skipped · ${result.uploaded} B uploaded · path ${camera.z.toFixed(1)}`
        } catch { fail() }
      })
    }
    const move = (forward: number, right: number, turn: number) => { walk(camera,forward,right,turn); request() }
    const directions = new Map<string, [number,number,number]>([
      ['w',[.32,0,0]],['s',[-.32,0,0]],['a',[0,-.22,0]],['d',[0,.22,0]],['arrowleft',[0,0,-.10]],['arrowright',[0,0,.10]],
    ])
    canvas.addEventListener('keydown', event => {
      const key = event.key.toLowerCase()
      if (event.metaKey || event.ctrlKey || event.altKey || (!directions.has(key) && !['arrowup','arrowdown','e','q'].includes(key))) return
      event.preventDefault()
      if (!held.size) last = performance.now()
      held.add(key)
      request()
    },options)
    canvas.addEventListener('keyup', event => held.delete(event.key.toLowerCase()),options)
    canvas.addEventListener('blur', () => held.clear(),options)
    window.addEventListener('blur', () => held.clear(),options)
    mode.addEventListener('change', () => {
      camera.flying = mode.selectedIndex === 1
      if (!camera.flying) {
        camera.height = 1.32
        if (!clear_ground(camera.x,camera.z)) camera.x = 0
      }
      request()
      canvas.focus()
    },options)
    canvas.addEventListener('pointerdown', event => { canvas.focus(); canvas.setPointerCapture(event.pointerId) },options)
    canvas.addEventListener('pointermove', event => {
      if (canvas.hasPointerCapture(event.pointerId)) {
        walk(camera,0,0,event.movementX*.005,-event.movementY*.005)
        request()
      }
    },options)
    for (const [id,key] of [['forward','w'],['back','s'],['left','arrowleft'],['right','arrowright']])
      document.getElementById(id)?.addEventListener('click', () => {
        const delta = directions.get(key)
        if (delta) move(...delta)
      },options)
    detail.addEventListener('change', () => { camera.sides = Number(detail.value); request() },options)
    inspect.addEventListener('click', async () => {
      if (!scene || inspect.disabled) return
      const at = revision
      inspecting = inspect.disabled = true
      try {
        const { coverage,submitted } = await snapshot(device,scene,camera)
        if (at !== revision || lifetime.signal.aborted) return
        lines.length = page = 0
        for (let id = 1; id <= population; id++)
          if (coverage[id]) lines.push(`Ruby ${id} · cut ${(id-1)%4+1} · ${coverage[id]} px`)
        summary = `${lines.length} visible of ${submitted} submitted`
        show(0)
      } catch { fail() } finally {
        inspecting = false
        inspect.disabled = frame !== 0
      }
    },options)
    const reset = () => {
      held.clear()
      camera = entrance()
      mode.selectedIndex = 0
      speed.value = '2.5'
      detail.value = '18'
      request()
    }
    document.getElementById('home')?.addEventListener('click',reset,options)
    reset()
  } catch { fail() }
}
const canvas = document.querySelector('#cave')
const status = document.querySelector('#status')
if (canvas instanceof HTMLCanvasElement && status instanceof HTMLOutputElement)
  void mount(canvas,status).catch(error => { status.textContent = error instanceof Error ? error.message : 'Unable to enter cavern' })
