// Frea crystal study · Mira (ChatGPT) for Bryan Maynard.
import { Recorder } from './recorder'
import { Cuts, crystal_layout, crystal_source, family_view } from './gallery'
import cavern from '@/Athenaeum/shaders/Cavern.wgsl'

export const entrance = () => ({ x: 0, z: -2.2, yaw: 0, sides: 18, pitch: -Math.atan(.1), height: 1.32, flying: false, grain: false })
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
  private readonly indices: Uint32Array<ArrayBuffer>
  private readonly resident?: GPUBuffer
  private readonly commands?: GPUBuffer
  private readonly choose?: GPUComputePipeline
  private readonly selection?: GPUBindGroup
  private readonly formula?: GPUComputePipeline
  private readonly output?: GPUBindGroup

  private readonly packed: Float32Array<ArrayBuffer>
  private readonly counts = new Uint32Array(4)
  private disposed = false

  constructor(private device: GPUDevice, private format: GPUTextureFormat, private strategy: 'pack' | 'index' | 'gpu' | 'regenerate' | 'formula' = 'pack', fixture?: Float32Array<ArrayBuffer>) {
    if (fixture && (fixture.length !== 8000 || strategy === 'formula' || strategy === 'regenerate'))
      throw new Error('Invalid cavern population')
    this.origins = fixture ?? (strategy === 'regenerate' ? new Float32Array(beds.length) : beds)
    this.indices = new Uint32Array(this.origins.length/8)
    this.packed = new Float32Array(this.origins.length)
    const indexed = strategy === 'index' || strategy === 'gpu' || strategy === 'formula'
    const module = device.createShaderModule({ code: crystal_source + '\n' + cavern })
    this.cuts = new Cuts(device,module)
    this.camera = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    this.instances = device.createBuffer({ size: indexed ? this.indices.byteLength : this.packed.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST | GPUBufferUsage.STORAGE })
    if (indexed) {
      this.resident = device.createBuffer({ size: this.origins.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
      if (strategy === 'formula') {
        this.formula = device.createComputePipeline({ layout:'auto', compute:{ module,entryPoint:'reconstruct' } })
        this.output = device.createBindGroup({ layout:this.formula.getBindGroupLayout(0),entries:[{ binding:7,resource:{ buffer:this.resident } }] })
      } else device.queue.writeBuffer(this.resident,0,this.origins)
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

  draw(target: GPUTexture, camera: Camera, inspect = false, cull = true, timestampWrites?: GPURenderPassTimestampWrites, corners?: GPUBuffer, timing?: Float64Array) {
    if (this.disposed) throw new Error('Cavern disposed')
    const { x,z,yaw,sides } = camera
    const { pitch, height } = camera
    if (typeof camera.grain !== 'boolean' || ![x,z,yaw,pitch,height].every(Number.isFinite) || Math.abs(x) > 2.55 || z < -4.4 || z > 18.4 ||
        Math.abs(pitch) > 1.4 || height < .2 || height > 3.6 || Math.abs(yaw) > 2*Math.PI || ![6,12,18].includes(sides))
      throw new Error('Invalid cavern view')
    if (target.width !== 1152 || target.height !== 720 || target.format !== this.format) throw new Error('Invalid cavern target')
    if (corners && (this.commands || sides !== 18 || corners.size !== 972)) throw new Error('Invalid facet indices')
    if (this.choose && !cull) throw new Error('Use packed reference for exhaustive drawing')
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    const encoder = this.device.createCommandEncoder()
    const cuts = this.cuts.prepare(encoder,{ ...family_view(), sides })
    const c = Math.cos(pitch), s = Math.sin(pitch)
    this.values.set([x,z,yaw,inspect && this.indices.length > 255 ? 2 : Number(inspect),height,c,s,Number(camera.grain)])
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
    const pass = encoder.beginRenderPass({ timestampWrites, colorAttachments: [{ view: target.createView(), loadOp: 'clear', storeOp: 'store' }],
      depthStencilAttachment: { view: this.depth.createView(), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'discard' } })
    pass.setPipeline(this.room)
    pass.setBindGroup(0,this.rock)
    pass.draw(3)
    pass.setPipeline(this.stone)
    pass.setBindGroup(0,this.facets)
    pass.setVertexBuffer(1,this.instances)
    if (corners) pass.setIndexBuffer(corners,'uint16')
    let first = 0
    for (let i = 0; i < 4; i++) {
      if (this.commands) {
        pass.setVertexBuffer(0,this.cuts.mesh(i))
        const family_bytes = this.indices.byteLength/4
        pass.setVertexBuffer(1,this.instances,i*family_bytes,family_bytes)
        pass.drawIndirect(this.commands,i*16)
        continue
      }
      if (!this.counts[i]) continue
      pass.setVertexBuffer(0,this.cuts.mesh(i))
      if (corners) pass.drawIndexed(sides*27,this.counts[i],0,0,first)
      else pass.draw(sides*27,this.counts[i],0,first)
      first += this.counts[i]
    }
    pass.end()
    const commands = encoder.finish()
    if (timing) timing[0] = performance.now()
    this.device.queue.submit([commands])
    if (timing) timing[1] = performance.now()

    return { submitted: this.commands ? null : submitted, rebuilt: cuts.rebuilt, uploaded: 32 + cuts.uploaded + bytes }
  }

  get population_size() { return this.indices.length }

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
export async function snapshot(device: GPUDevice, scene: Cavern, camera: Camera, cull = true, corners?: GPUBuffer) {
  const texture = device.createTexture({ size: [1152,720], format: navigator.gpu.getPreferredCanvasFormat(),
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
  const buffer = device.createBuffer({ size: 1152*720*4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
  try {
    const result = scene.draw(texture,camera,true,cull,undefined,corners)
    const encoder = device.createCommandEncoder()
    encoder.copyTextureToBuffer({ texture },{ buffer, bytesPerRow: 4608 },[1152,720])
    device.queue.submit([encoder.finish()])
    await buffer.mapAsync(GPUMapMode.READ)
    const pixels = new Uint8ClampedArray(buffer.getMappedRange()).slice()
    const wide = scene.population_size > 255
    const coverage = new Uint32Array(scene.population_size+1)
    for (let i = 3; i < pixels.length; i += 4) {
      const id = pixels[i]+(wide && pixels[i] ? 255*pixels[i-2] : 0)
      if (id > scene.population_size) throw new Error('Invalid cavern ID')
      coverage[id]++
    }
    return { ...result, coverage, pixels }
  } finally {
    buffer.destroy()
    texture.destroy()
  }
}

// Experimental queue-completion budget, not a frame-rate guarantee.
export class George {
  fine = true
  private streak = 0
  private cooldown = 0
  private baseline = 0
  private readonly samples = new Float64Array(5)
  outcome = ''
  get needs_control() { return this.outcome === 'checking queue' }

  // Only sample an already drained queue, never subtract unrelated clocks.
  control(ms: number, visible = false) {
    if (!this.needs_control) return
    const valid = Number.isFinite(ms) && ms > 0
    if (!valid || ms >= 20 || ms >= .5*this.baseline) {
      this.baseline = 0
      this.cooldown = 4
      this.outcome = valid ? 'slow empty queue' : 'uncertain queue'
      return
    }
    if (visible) {
      this.baseline = 0
      this.cooldown = 4
      this.outcome = 'compare offscreen'
      return
    }
    this.fine = false
    this.outcome = 'testing'
  }

  observe(ms: number) {
    if (this.needs_control) return
    const valid = Number.isFinite(ms) && ms > 0
    if (this.baseline) {
      if (valid) {
        this.samples[this.streak++] = ms
        if (this.streak < 5) return
      }
      const helped = valid && this.samples.sort()[2] <= .8*this.baseline
      this.fine = !helped
      this.outcome = helped ? 'faster sample' : valid ? 'no clear gain' : 'inconclusive'
      this.baseline = this.streak = 0
      this.cooldown = 4
      return
    }
    if (!valid || this.cooldown) {
      this.streak = 0
      if (valid) this.cooldown--
      return
    }
    // After a failed trial, require sustained headroom before rearming.
    if (!this.fine || this.outcome) {
      this.streak = ms < 12 ? this.streak+1 : 0
      if (this.streak === 6) {
        this.fine = true
        this.outcome = ''
        this.streak = 0
        this.cooldown = 4
      }
      return
    }
    if (ms <= 20) { this.streak = 0; return }
    this.samples[this.streak++] = ms
    if (this.streak === 3) {
      this.baseline = this.samples.subarray(0,3).sort()[1]
      this.streak = 0
      this.outcome = 'checking queue'
    }
  }
}

// Host experiment: count display opportunities, not key-repeat events or GPU ticks.
export class Pacer {
  private consecutive = 0
  private overlaps = 0
  private startup = true
  private testing = false
  probe_ms?: number
  trial?: {at:number,overlaps:number,retained?:boolean}

  constructor(private initial = 24, readonly strategy = 'auto') {
    if (strategy === 'two') this.try_overlap(0)
    if (this.fixed) this.limit = 2
  }

  get fixed() { return this.strategy === 'pair' || this.strategy === 'reserve' }

  allowance(changed: boolean) {
    return this.strategy === 'reserve' && !changed ? 1 : this.limit
  }

  entrance(ms: number) {
    if (this.strategy !== 'probe' || this.turns || !this.startup || this.probe_ms !== undefined || !Number.isFinite(ms) || ms < 0) return
    this.probe_ms = ms
    if (ms > 25) this.try_overlap(0)
  }

  private try_overlap(at: number) {
    this.testing = true
    this.startup = false
    this.trial = {at,overlaps:0}
    this.limit = 2
    this.revision++
    this.turns = this.blocked = this.worst_wait = this.drain = this.samples = 0
  }

  interrupt() { this.consecutive = 0 }
  limit = 1
  worst = 0
  decision?: {window:number,from:number,blocked_before:number,blocked_after:number,wait_before:number,wait_after:number,
    drain_before:number,drain_after:number,retained:boolean}
  private turns = 0
  private blocked = 0
  private worst_wait = 0
  private drain = 0
  private samples = 0
  private cooldown = 0
  private baseline?: { blocked: number, wait: number, drain: number }
  private quiet = 0
  revision = 0

  complete(ms: number, revision: number) {
    if (this.fixed || revision !== this.revision || !Number.isFinite(ms) || ms <= 0) return
    this.drain += ms
    this.samples++
  }

  opportunity(full: boolean, wait: number, pending = 0) {
    if (!Number.isFinite(wait) || wait < 0) return
    if (full) this.blocked++
    this.worst_wait = Math.max(this.worst_wait,wait)
    this.worst = Math.max(this.worst,wait)
    if (this.fixed) return
    this.consecutive = full ? this.consecutive+1 : 0
    if (this.startup && this.strategy === 'early' && this.consecutive === 3) {
      this.try_overlap(this.turns+1)
      return
    }
    if (this.testing && pending === 1) this.overlaps++
    if (++this.turns < this.initial) return
    this.startup = false
    const drain = this.samples ? this.drain/this.samples : 0
    const before = this.limit
    if (this.testing && this.trial) {
      // A provisional second slot must actually carry fresh work. This is
      // evidence of use, not a counterfactual measurement of improvement.
      const keep = this.overlaps >= 3 && this.blocked === 0 && drain > 0 && drain <= 40
      this.trial.overlaps = this.overlaps
      this.trial.retained = keep
      if (!keep) this.limit = 1
      this.testing = false
      this.cooldown = keep ? 1 : 0
    } else if (this.baseline) {
      const prior = this.baseline
      const helped = drain > 0 && this.blocked < prior.blocked && this.worst_wait <= prior.wait && drain <= prior.drain*1.25+2
      this.decision = {window:this.initial,from:this.limit-1,blocked_before:prior.blocked,blocked_after:this.blocked,
        wait_before:prior.wait,wait_after:this.worst_wait,drain_before:prior.drain,drain_after:drain,retained:helped}
      if (!helped) this.limit--
      this.baseline = undefined
      this.cooldown = helped ? 1 : 3
    } else if (this.cooldown) this.cooldown--
    else if (this.limit > 1 && this.blocked === 0 && drain > 40) {
      if (++this.quiet === 3) {
        this.limit--
        this.cooldown = 2
      }
    } else {
      this.quiet = 0
      if (this.limit < 3 && this.blocked >= 3 && drain > 0) {
        this.baseline = {blocked:this.blocked,wait:this.worst_wait,drain}
        this.limit++
      }
    }
    // Compare equal windows, then use the longer steady-state interval.
    if (!this.baseline) this.initial = 24
    if (before !== this.limit) {
      this.revision++
      this.quiet = 0
    }
    this.turns = this.blocked = this.worst_wait = this.drain = this.samples = 0
  }
}

export function draw_status(camera: Camera, submitted: number, rebuilt: number, uploaded: number) {
  return `Analytic · 4 shared cuts · ${rebuilt} rebuilt · ${submitted} of 60 submitted · ${(population-submitted)*camera.sides*9} triangles skipped · ${uploaded} B uploaded · path ${camera.z.toFixed(1)}`
}

type WalkObserver = {
  sent(at: number, capacity: number): void
  available(at: number, pending: number, capacity: number, completed: boolean): void
}

export async function mount(canvas: HTMLCanvasElement, status: HTMLOutputElement, observer = location.hash.slice(1), signal?: AbortSignal, study?: WalkObserver) {
  const detail = document.querySelector('#detail')
  if (!(detail instanceof HTMLSelectElement)) throw new Error('Missing cavern controls')
  status.textContent = 'Starting WebGPU: requesting an adapter…'
  const context = canvas.getContext('webgpu')
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter || !context) throw new Error('Use a WebGPU browser in a secure context.')
  status.textContent = 'Starting WebGPU: requesting a device…'
  if (signal?.aborted) return
  const device = await adapter.requestDevice()
  if (signal?.aborted) { device.destroy(); return }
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
  signal?.addEventListener('abort',stop,options)
  window.addEventListener('pagehide',stop,options)
  device.addEventListener('uncapturederror',fail,options)
  void device.lost.then(fail)
  try {
    const format = navigator.gpu.getPreferredCanvasFormat()
    context.configure({ device,format })
    scene = new Cavern(device,format)
    const mode = document.querySelector('#mode'), speed = document.querySelector('#speed')
    const grain = document.querySelector('#grain')
    if (!(mode instanceof HTMLSelectElement && speed instanceof HTMLSelectElement && grain instanceof HTMLSelectElement)) throw new Error('Missing camera controls')
    const limit = document.querySelector('#limit')
    if (!(limit instanceof HTMLSelectElement)) throw new Error('Missing submission limit')
    const held = new Set<string>()
    let capacity = 1, pending = 0, peak = 0, checking = false
    let epoch = 0
    let pacer: Pacer | undefined, waiting_since: number | undefined

    const strategy = study && ['pair','reserve'].includes(observer) ? observer : ['early','two','probe','baseline'].includes(observer) ? observer : 'auto'
    const timing = new Float64Array(2)
    let record: Recorder | undefined
    let views = 0, panel = -Infinity, ready = false, drawn = NaN, yaw = 0, rebuilt = 0, queue = -1
    const report = () => ({observer:['full','4hz','baseline','off'].includes(observer) ? observer : 'quiet',
      strategy:pacer?.strategy,probe_ms:pacer?.probe_ms,trial:pacer?.trial && {...pacer.trial},
      study:'frea-walk-v1',policy:limit.value,capacity,peak,views,worst_wait_ms:pacer?.worst,
      grain:grain.value,sides:camera.sides,queue_ms:queue,reason:george?.outcome || (queue<=0 ? 'unresolved' :
        queue>20 ? 'over budget' : queue<12 ? 'headroom' : 'in range'),
      decision:pacer?.decision && {...pacer.decision},presentation:george ? 'steady fine' : grain.value,budget:record?.budget(pacer?.worst),data:record?.report()})
    Object.defineProperties(canvas,{
      walkState:{get:() => ({drawn,yaw,rebuilt,capacity,pending,peak,queue,views,grain:camera.grain,george:!!george,
        ready:ready && !lifetime.signal.aborted && !frame && !checking && !inspecting && !dirty})},
      walkReport:{value:report}
    })
    let george: George | undefined
    const restart = () => {
      epoch++
      peak = views = 0
      queue = -1
      panel = -Infinity
      record = observer === 'off' ? undefined : new Recorder()
      pacer = limit.value === 'Auto' ? new Pacer(strategy === 'baseline' ? 24 : 16,strategy) : undefined
      waiting_since = undefined
      if (pacer) capacity = pacer.limit
      george = grain.selectedIndex === 2 ? new George() : undefined
      request()
    }
    const axis = (a: string,b: string) => Number(held.has(a))-Number(held.has(b))
    let changed = false
    let last = 0, inspecting = false, dirty = false
    const request = () => {
      revision++
      if (lifetime.signal.aborted) return
      if (checking || inspecting || (!pacer && pending >= capacity)) { dirty = true; return }
      if (frame) return
      frame = requestAnimationFrame(now => {
        frame = 0
        if (!scene || lifetime.signal.aborted) return
        if (checking || inspecting) { dirty = true; return }
        const active = pacer
        const moving = held.size > 0 && !document.hidden
        const sample = moving ? record : undefined
        const id = sample?.begin(now,pending,camera.z) ?? -1
        if (!moving) record?.pause()
        if (active && moving) {
          waiting_since ??= now
          active.opportunity(pending >= active.allowance(changed),now-waiting_since,pending)
          if (active.limit > capacity) study?.available(performance.now(),pending,active.limit,false)
          capacity = active.limit
        }
        if (!active && pending >= capacity) { dirty = true; return }
        try {
          if (held.size) {
            const dt = clamp((now-last)/1000,0,.06)
            last = now
            const f = axis('w','s'), r = axis('d','a'), u = camera.flying ? axis('e','q') : 0
            const scale = Number(speed.value)*dt/Math.max(1,Math.hypot(f,r,u))
            walk(camera,f*scale,r*scale,axis('arrowright','arrowleft')*dt*1.8,axis('arrowup','arrowdown')*dt*1.5,u*scale)
          }
          // Advance motion even if this particular view cannot be submitted.
          // Keep only the most recent pose and draw it once a slot returns.
          if (pending >= (active && moving ? active.allowance(changed) : capacity)) {
            if (sample && id >= 0) sample.blocked++
            dirty = true
            if (held.size) request()
            return
          }
          dirty = false
          waiting_since = undefined
          changed = false
          const pace_revision = active?.revision
          // A new policy object invalidates outstanding measurements, but ordinary
          // pointer movement must not starve the policy of completion samples.
          const trial = document.hidden ? undefined : george
          const generation = epoch
          // Never expose the offscreen policy's trial and rollback on a live walk.
          camera.grain = grain.selectedIndex !== 0
          const first = !ready
          const target = context.getCurrentTexture()
          const start = performance.now()
          const result = scene.draw(target,camera,false,true,undefined,undefined,sample || study ? timing : undefined)
          if (result.submitted === null) throw new Error('Missing CPU count')
          const submitted_at = sample ? timing[1] : start
          study?.sent(timing[1],capacity)
          pending++
          peak = Math.max(peak,pending)
          drawn = camera.z
          yaw = camera.yaw
          rebuilt = result.rebuilt
          if (!ready) {
            status.textContent = ''
            ready = true
          }
          const update = observer === 'full' || (observer === '4hz' && now-panel >= 250)
          if (update) {
            panel = now
            status.textContent = draw_status(camera,result.submitted,rebuilt,result.uploaded)
          }
          if (moving && !rebuilt) {
            views++
            if (sample) {
              sample.peak = Math.max(sample.peak,pending)
              sample.draw(id,views,camera.z,result.submitted,start,timing,update)
            }
          } else record?.pause()
          void device.queue.onSubmittedWorkDone().then(async () => {
            if (lifetime.signal.aborted) return
            pending--
            study?.available(performance.now(),pending,capacity,true)
            if (first && active && generation === epoch && !document.hidden) {
              active.entrance(performance.now()-start)
              capacity = active.limit
            }
            if (generation === epoch && !result.rebuilt && !document.hidden) {
              const completed = performance.now()
              queue = completed-start
              sample?.complete(id,completed-submitted_at)
              if (moving && active) active.complete(queue,pace_revision)
            }
            if (generation === epoch && trial && trial === george && !document.hidden && !result.rebuilt) {
              const ms = performance.now()-start
              if (!active && capacity === 1) trial.observe(ms)
              if (trial.needs_control) {
                checking = true
                // An inspection can enqueue a readback behind this draw.
                const idle = performance.now()
                if (!inspecting) await device.queue.onSubmittedWorkDone()
                if (lifetime.signal.aborted) return
                trial.control(inspecting ? NaN : performance.now()-idle,true)
                checking = false
              }
            }
            if (dirty || (held.size && pending < capacity)) request()
          }).catch(fail)
          if (held.size && (active || pending < capacity)) request()
        } catch { fail() }
      })
    }
    const move = (forward: number, right: number, turn: number) => { walk(camera,forward,right,turn); request() }
    const directions = new Map<string, [number,number,number]>([
      ['w',[.32,0,0]],['s',[-.32,0,0]],['a',[0,-.22,0]],['d',[0,.22,0]],['arrowleft',[0,0,-.10]],['arrowright',[0,0,.10]],
    ])
    canvas.addEventListener('keydown', event => {
      const key = event.key.toLowerCase()
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (key === 'h' || key === 'r') {
        if (event.repeat || !record) return
        if (key === 'h') record.mark(performance.now(),held.size>0,event.isTrusted)
        else if (event.isTrusted) {
          const link = document.createElement('a')
          link.href = URL.createObjectURL(new Blob([JSON.stringify(report())],{type:'application/json'}))
          link.download = 'frea-walk.json'
          link.click()
          setTimeout(() => URL.revokeObjectURL(link.href),1000)
        }
        return
      }
      if (!directions.has(key) && !['arrowup','arrowdown','e','q'].includes(key)) return
      event.preventDefault()
      if (!held.size) {
        record?.pause()
        pacer?.interrupt()
        waiting_since = undefined
        last = performance.now()
      }
      if (!held.has(key)) changed = true
      held.add(key)
      request()
    },options)
    canvas.addEventListener('keyup', event => {
      if (held.delete(event.key.toLowerCase())) changed = true
    },options)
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
    limit.addEventListener('change', () => {
      const value = Number(limit.value)
      capacity = [1,2,3,4,8].includes(value) ? value : 1
      restart()
    },options)
    grain.addEventListener('change',restart,options)
    document.addEventListener('visibilitychange', () => {
      held.clear()
      epoch++
      record?.pause()
      waiting_since = undefined
      if (!document.hidden) request()
    },options)
    detail.addEventListener('change', () => { camera.sides = Number(detail.value); restart() },options)
    Object.defineProperty(canvas,'inspectView',{value:async () => {
      if (!scene || !ready || frame || held.size || checking || inspecting || pending || lifetime.signal.aborted) return
      const at = revision
      inspecting = true
      record?.pause()
      try {
        const { coverage,submitted } = await snapshot(device,scene,camera)
        if (at !== revision || lifetime.signal.aborted) return
        const visible = []
        for (let id=1; id<=population; id++)
          if (coverage[id]) visible.push({id,cut:(id-1)%4+1,pixels:coverage[id]})
        return {submitted,visible}
      } catch { fail() } finally {
        inspecting = false
        if (dirty) request()
      }
    }})
    const reset = () => {
      held.clear()
      camera = entrance()
      mode.selectedIndex = 0
      speed.value = '2.5'
      detail.value = '18'
      grain.selectedIndex = 0
      capacity = 1
      limit.value = 'Auto'
      restart()
    }
    document.getElementById('home')?.addEventListener('click',reset,options)
    reset()
  } catch { fail() }
}
const canvas = document.querySelector('#cave')
const status = document.querySelector('#status')
if (canvas instanceof HTMLCanvasElement && status instanceof HTMLOutputElement)
  void mount(canvas,status).catch(error => { status.textContent = error instanceof Error ? error.message : 'Unable to enter cavern' })
