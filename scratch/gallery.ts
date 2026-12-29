// Frea · shared cuts and independent stones. Mira (ChatGPT) for Bryan Maynard.
import crystal from '@/Athenaeum/shaders/Crystal.wgsl'
import gallery from '@/Athenaeum/shaders/Gallery.wgsl'

export const stone_bytes = 18 * 27 * 32
export const family_view = () => ({ profiles: 4, separate: false, edited: false, angle: Math.PI / 12, sides: 18 })
export type FamilyView = ReturnType<typeof family_view>

type Slot = { mesh: GPUBuffer, shape: GPUBuffer, bindings: GPUBindGroup, key: number }

export const crystal_source = crystal + '\n' + gallery
export const crystal_layout: GPUVertexBufferLayout = { arrayStride: 32, attributes: [
  { shaderLocation: 0, offset: 0, format: 'float32x4' }, { shaderLocation: 1, offset: 16, format: 'float32x4' },
] }

export class Cuts {
  readonly uniforms: GPUBuffer
  private readonly cutter: GPUComputePipeline
  private readonly slots: Slot[] = []
  private readonly values = new Float32Array(12)
  private readonly integers = new Uint32Array(this.values.buffer)
  private readonly cut = new Float32Array(4)
  private disposed = false

  constructor(private device: GPUDevice, module: GPUShaderModule) {
    this.cutter = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'build_family' } })
    this.uniforms = device.createBuffer({ size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  }

  mesh(index: number) {
    return this.slots[index].mesh
  }

  private reserve(count: number) {
    while (this.slots.length > count) {
      const slot = this.slots.pop()
      slot?.shape.destroy()
      slot?.mesh.destroy()
    }
    while (this.slots.length < count) {
      const mesh = this.device.createBuffer({ size: stone_bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX })
      const shape = this.device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
      const bindings = this.device.createBindGroup({ layout: this.cutter.getBindGroupLayout(0),
        entries: [this.uniforms, mesh, shape].map((buffer,binding) => ({ binding, resource: { buffer } })) })
      this.slots.push({ mesh, shape, bindings, key: -1 })
    }
  }

  prepare(encoder: GPUCommandEncoder, view: FamilyView) {
    if (this.disposed) throw new Error('Gallery disposed')
    const { profiles, separate, edited, angle, sides } = view
    if (![1,4,16].includes(profiles) || ![6,12,18].includes(sides) || !Number.isFinite(angle) ||
        typeof separate !== 'boolean' || typeof edited !== 'boolean') throw new Error('Invalid family')
    const meshes = separate ? 16 : profiles
    this.reserve(meshes)
    this.values[0] = angle % (2 * Math.PI)
    this.values[1] = .17
    this.integers[4] = sides
    this.integers[8] = this.integers[9] = 4
    const queue = this.device.queue
    queue.writeBuffer(this.uniforms, 0, this.values)
    let compute: GPUComputePassEncoder | undefined
    let rebuilt = 0
    for (let i = 0; i < meshes; i++) {
      const slot = this.slots[i]
      const id = Math.floor(i * profiles / meshes)
      const changed = id === 0 && edited
      // Profile numbers have the same meaning across grouping modes.
      const key = (sides * 16 + id) * 2 + Number(changed)
      if (slot.key === key) continue
      this.cut[0] = [.65,1.27,.95,.88][id % 4]
      this.cut[1] = [1.14,.72,1,.93][id % 4]
      this.cut[2] = [0,0,.44,-.39][id % 4] + .045 * Math.floor(id / 4)
      this.cut[3] = changed ? .52 : -.08 * Math.floor(id / 4)
      queue.writeBuffer(slot.shape, 0, this.cut)
      compute ??= encoder.beginComputePass()
      compute.setPipeline(this.cutter)
      compute.setBindGroup(0, slot.bindings)
      compute.dispatchWorkgroups(Math.ceil(sides * 5 / 64))
      slot.key = key
      rebuilt++
    }
    compute?.end()
    return { meshes, rebuilt, bytes: meshes * stone_bytes, uploaded: 48 + rebuilt * 16 }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.reserve(0)
    this.uniforms.destroy()
  }
}

export class Gallery {
  private readonly cuts: Cuts
  private readonly depth: GPUTexture
  private readonly room: GPURenderPipeline
  private readonly stone: GPURenderPipeline
  private readonly facets: GPUBindGroup
  private disposed = false

  constructor(private device: GPUDevice, private format: GPUTextureFormat) {
    const module = device.createShaderModule({ code: crystal_source })
    this.cuts = new Cuts(device, module)
    this.depth = device.createTexture({ size: [1152,720], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT })
    const render = (entryPoint: string, fragment: string, buffers: GPUVertexBufferLayout[]) =>
      device.createRenderPipeline({ layout: 'auto', vertex: { module, entryPoint, buffers },
        fragment: { module, entryPoint: fragment, targets: [{ format }] },
        depthStencil: { format: 'depth24plus', depthCompare: 'less', depthWriteEnabled: true } })
    this.room = render('backdrop', 'velvet', [])
    this.stone = render('specimen', 'ruby', [crystal_layout])
    this.facets = device.createBindGroup({ layout: this.stone.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: this.cuts.uniforms } }] })
  }

  draw(target: GPUTexture, view: FamilyView) {
    if (this.disposed) throw new Error('Gallery disposed')
    if (target.width !== 1152 || target.height !== 720 || target.format !== this.format) throw new Error('Invalid gallery target')
    const encoder = this.device.createCommandEncoder()
    const result = this.cuts.prepare(encoder, view)
    const { meshes } = result
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view: target.createView(), loadOp: 'clear', storeOp: 'store' }],
      depthStencilAttachment: { view: this.depth.createView(), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'discard' },
    })
    pass.setPipeline(this.room)
    pass.draw(3)
    pass.setPipeline(this.stone)
    pass.setBindGroup(0, this.facets)
    const copies = 16 / meshes
    for (let i = 0; i < meshes; i++) {
      pass.setVertexBuffer(0, this.cuts.mesh(i))
      pass.draw(view.sides * 27, copies, 0, i * copies)
    }
    pass.end()
    this.device.queue.submit([encoder.finish()])
    return result
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.cuts.dispose()
    this.depth.destroy()
  }
}

async function mount(canvas: HTMLCanvasElement, stats: HTMLOutputElement) {
  const profiles = document.querySelector('#profiles')
  const separate = document.querySelector('#separate')
  const angle = document.querySelector('#angle')
  const edit = document.querySelector('#edit')
  const reset = document.querySelector('#reset')
  if (!(profiles instanceof HTMLSelectElement && separate instanceof HTMLInputElement && angle instanceof HTMLInputElement && edit && reset))
    throw new Error('Missing gallery controls')
  const context = canvas.getContext('webgpu')
  const adapter = await navigator.gpu?.requestAdapter()
  if (!context || !adapter) throw new Error('Use a WebGPU browser in a secure context.')
  const device = await adapter.requestDevice()
  const lifetime = new AbortController()
  const options = { signal: lifetime.signal }
  let scene: Gallery | undefined
  const stop = () => {
    if (lifetime.signal.aborted) return
    lifetime.abort()
    scene?.dispose()
    context.unconfigure()
    device.destroy()
  }
  const fail = () => {
    if (lifetime.signal.aborted) return
    stats.textContent = 'WebGPU interrupted. Reload to retry.'
    stop()
  }
  window.addEventListener('pagehide', stop, options)
  void device.lost.then(fail)
  device.addEventListener('uncapturederror', fail, options)
  try {
    const format = navigator.gpu.getPreferredCanvasFormat()
    context.configure({ device, format })
    scene = new Gallery(device, format)
    let edited = false
    const draw = () => {
      if (!scene || lifetime.signal.aborted) return
      try {
        const result = scene.draw(context.getCurrentTexture(), { profiles: Number(profiles.value), separate: separate.checked,
          angle: Number(angle.value) * Math.PI / 180, edited, sides: 18 })
        stats.textContent = `${result.meshes} meshes · ${result.rebuilt} rebuilt · ${result.bytes} vertex bytes · ${result.uploaded} bytes uploaded`
      } catch { fail() }
    }
    const restore = () => {
      edited = separate.checked = false
      profiles.value = '4'
      angle.value = '15'
      draw()
    }
    profiles.addEventListener('change', draw, options)
    separate.addEventListener('change', draw, options)
    angle.addEventListener('input', draw, options)
    edit.addEventListener('click', () => { edited = !edited; draw() }, options)
    reset.addEventListener('click', restore, options)
    restore()
  } catch { fail() }
}

const canvas = document.querySelector('#gallery')
const stats = document.querySelector('#stats')
if (canvas instanceof HTMLCanvasElement && stats instanceof HTMLOutputElement)
  void mount(canvas, stats).catch(error => { stats.textContent = error instanceof Error ? error.message : 'Unable to open gallery' })
