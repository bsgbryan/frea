// Frea scratch study · original analytic crystal by Mira (ChatGPT) for Bryan Maynard.
import shader from '@/Athenaeum/shaders/Crystal.wgsl'

export type CrystalView = { yaw: number, pitch: number, zoom: number, copies: number, sides: number, compare: boolean, population: number, pixels: number, shoulder: number }
export const initial_view = (): CrystalView => ({ yaw: .33, pitch: .32, zoom: .94, copies: 1, sides: 18, compare: false, population: 0, pixels: 40, shoulder: 0 })

// Each projected box fits in one cell even at the steepest allowed tilt.
export function grid(population: number) {
  switch (population) {
    case 1: return { columns: 1, rows: 1, limit: 560 }
    case 4: case 16: case 64: case 256: {
      const side = Math.sqrt(population)
      return { columns: side, rows: side, limit: Math.floor(560 / side) }
    }
    case 10: return { columns: 2, rows: 5, limit: 112 }
    case 100: return { columns: 8, rows: 13, limit: 42 }
    case 1000: return { columns: 25, rows: 40, limit: 14 }
    default: throw new Error('Invalid ruby population')
  }
}

export function deformation(frame: number, interval: number) {
  if (![0, 1, 6].includes(interval) || !Number.isInteger(frame) || frame < 0 || frame > 24)
    throw new Error('Invalid ruby sequence')
  if (!interval) return 0
  const phase = Math.floor(frame / interval) * interval % 24
  return .034 * Math.sin(phase * Math.PI / 12)
}

// Four strips of quads and one fan. Camera changes never invalidate the cut.
export class Crystal {
  private readonly uniforms: GPUBuffer
  private readonly mesh: GPUBuffer
  private readonly depth: GPUTexture
  private readonly cutter: GPUComputePipeline
  private readonly room: GPURenderPipeline
  private readonly stone: GPURenderPipeline
  private readonly cutting: GPUBindGroup
  private readonly lighting: GPUBindGroup
  private readonly facets: GPUBindGroup
  private readonly values = new Float32Array(12)
  private readonly integers = new Uint32Array(this.values.buffer)
  private readonly extractor: GPUComputePipeline
  private readonly tracer: GPURenderPipeline
  private readonly tracing: GPUBindGroup
  private extracted?: GPUBuffer
  private extraction?: GPUBindGroup
  private extracted_sides = 0
  extractions = 0
  private previous = 0
  private shoulder = 0
  private extracted_shoulder = 0
  private disposed = false
  generations = 0

  constructor(private device: GPUDevice, format: GPUTextureFormat, width: number, height: number) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
        width > 1152 || height > 720 || Math.max(width, height) > device.limits.maxTextureDimension2D)
      throw new Error('Invalid crystal surface')
    this.values[6] = width
    this.values[7] = height
    const module = device.createShaderModule({ code: shader })
    this.cutter = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'cut' } })
    this.extractor = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'extract' } })
    const render = (entryPoint: string, fragment: string, buffers: GPUVertexBufferLayout[]) =>
      device.createRenderPipeline({ layout: 'auto', vertex: { module, entryPoint, buffers },
        fragment: { module, entryPoint: fragment, targets: [{ format }] },
        depthStencil: { format: 'depth24plus', depthCompare: fragment === 'trace' ? 'always' : 'less', depthWriteEnabled: true } })
    this.room = render('backdrop', 'evening', [])
    this.tracer = render('bounds', 'trace', [])
    this.stone = render('crystal', 'ruby', [{ arrayStride: 32, attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x4' },
      { shaderLocation: 1, offset: 16, format: 'float32x4' },
    ] }])
    this.uniforms = device.createBuffer({ size: this.values.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    this.mesh = device.createBuffer({ size: 18 * 27 * 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX })
    this.depth = device.createTexture({ size: [width, height], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT })
    const bind = (pipeline: GPUComputePipeline | GPURenderPipeline, buffers: GPUBuffer[]) =>
      device.createBindGroup({ layout: pipeline.getBindGroupLayout(0),
        entries: buffers.map((buffer, binding) => ({ binding, resource: { buffer } })) })
    this.cutting = bind(this.cutter, [this.uniforms, this.mesh])
    this.lighting = bind(this.room, [this.uniforms])
    this.tracing = bind(this.tracer, [this.uniforms])
    this.facets = bind(this.stone, [this.uniforms])
  }

  draw(target: GPUTexture, view: CrystalView, background = true) {
    if (this.disposed) throw new Error('Crystal disposed')
    const { yaw, pitch, zoom, copies, sides } = view
    if (![6, 12, 18].includes(sides) || ![1, 3].includes(copies) || !Number.isFinite(yaw) ||
        !Number.isFinite(pitch) || pitch < .12 || pitch > .8 || !Number.isFinite(zoom) || zoom < .55 || zoom > 1.45)
      throw new Error('Invalid crystal view')
    if (target.width !== this.values[6] || target.height !== this.values[7]) throw new Error('Wrong crystal target')
    const { population, pixels, shoulder } = view
    const layout = population === 0 ? undefined : grid(population)
    if (!Number.isFinite(shoulder) || Math.abs(shoulder) > .034 ||
        (layout && (!view.compare || target.width !== 1152 || target.height !== 720 ||
          !Number.isInteger(pixels) || pixels < 4 || pixels > layout.limit)))
      throw new Error('Invalid ruby grid')
    const rebuild = sides !== this.previous || shoulder !== this.shoulder
    const extract = view.compare && (sides !== this.extracted_sides || shoulder !== this.extracted_shoulder)
    this.values[0] = yaw % (2 * Math.PI)
    this.values[1] = pitch
    this.values[2] = layout ? pixels * 2 / (1.78 * target.height) : view.compare ? zoom * .64 : zoom
    this.integers[3] = population || copies
    this.integers[8] = layout?.columns ?? 0
    this.integers[9] = layout?.rows ?? 0
    this.values[10] = shoulder
    this.integers[4] = sides
    this.integers[5] = Number(view.compare)
    this.device.queue.writeBuffer(this.uniforms, 0, this.values)
    const encoder = this.device.createCommandEncoder()
    if (rebuild) {
      const compute = encoder.beginComputePass()
      compute.setPipeline(this.cutter)
      compute.setBindGroup(0, this.cutting)
      compute.dispatchWorkgroups(Math.ceil(sides * 5 / 64))
      compute.end()
    }
    if (extract) {
      this.extracted ??= this.device.createBuffer({ size: this.mesh.size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX })
      this.extraction ??= this.device.createBindGroup({ layout: this.extractor.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: this.uniforms } }, { binding: 1, resource: { buffer: this.extracted } },
      ] })
      const compute = encoder.beginComputePass()
      compute.setPipeline(this.extractor)
      compute.setBindGroup(0, this.extraction)
      compute.dispatchWorkgroups(Math.ceil(sides * 5 / 64))
      compute.end()
    }
    const render = encoder.beginRenderPass({
      colorAttachments: [{ view: target.createView(), loadOp: 'clear', storeOp: 'store' }],
      depthStencilAttachment: { view: this.depth.createView(), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'discard' },
    })
    // Transparent clear gives offscreen checks an exact coverage mask.
    if (background) {
      render.setPipeline(this.room)
      render.setBindGroup(0, this.lighting)
      render.draw(3)
    }
    render.setPipeline(this.stone)
    render.setBindGroup(0, this.facets)
    render.setVertexBuffer(0, this.mesh)
    const instances = population || 1
    render.draw(sides * 27, view.compare ? instances : copies)
    if (view.compare && this.extracted) {
      render.setVertexBuffer(0, this.extracted)
      render.draw(sides * 27, instances, 0, instances)
      render.setPipeline(this.tracer)
      render.setBindGroup(0, this.tracing)
      const left = Math.floor(target.width * 2 / 3)
      render.setScissorRect(left, 0, target.width - left, target.height)
      render.draw(layout ? 6 : 3, instances)
    }
    render.end()
    this.device.queue.submit([encoder.finish()])
    if (rebuild) this.generations++
    this.previous = sides
    this.shoulder = shoulder
    if (extract) {
      this.extracted_shoulder = shoulder
      this.extractions++
      this.extracted_sides = sides
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.extracted?.destroy()
    this.mesh.destroy()
    this.uniforms.destroy()
    this.depth.destroy()
  }
}

export async function mount_crystal(canvas: HTMLCanvasElement, report: HTMLOutputElement) {
  const context = canvas.getContext('webgpu')
  const adapter = await navigator.gpu?.requestAdapter()
  if (!context || !adapter) throw new Error('WebGPU unavailable. Use a WebGPU browser in a secure context.')
  const device = await adapter.requestDevice()
  const format = navigator.gpu.getPreferredCanvasFormat()
  const lifetime = new AbortController()
  const options = { signal: lifetime.signal }
  let frame = 0
  let scene: Crystal | undefined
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
    report.textContent = 'WebGPU interrupted. Reload to retry.'
    stop()
  }
  void device.lost.then(fail)
  device.addEventListener('uncapturederror', fail, options)
  try {
    context.configure({ device, format, alphaMode: 'opaque' })
    device.pushErrorScope('validation')
    scene = new Crystal(device, format, canvas.width, canvas.height)
    if (await device.popErrorScope()) throw new Error('Crystal pipeline unavailable')
    const cut = document.querySelector('#cut')
    const zoom = document.querySelector('#zoom')
    const copies = document.querySelector('#copies')
    const compare = document.querySelector('#compare')
    const labels = document.querySelector('#labels')
    const reset = document.querySelector('#reset')
    if (!(cut instanceof HTMLSelectElement && zoom instanceof HTMLInputElement && copies instanceof HTMLInputElement && compare instanceof HTMLInputElement && labels instanceof HTMLElement && reset))
      throw new Error('Missing crystal controls')
    const handful = document.querySelector('#handful')
    const population = document.querySelector('#population')
    const area = document.querySelector('#area')
    const size = document.querySelector('#size')
    const pixels = document.querySelector('#pixels')
    const rate = document.querySelector('#rate')
    const play = document.querySelector('#play')
    const progress = document.querySelector('#progress')
    const title = document.querySelector('#title')
    const changes = document.querySelector('#changes')
    if (!(area instanceof HTMLSelectElement && handful instanceof HTMLInputElement && population instanceof HTMLSelectElement && size instanceof HTMLInputElement &&
          pixels && rate instanceof HTMLSelectElement && play instanceof HTMLButtonElement && progress && title && changes instanceof HTMLElement))
      throw new Error('Missing ruby controls')
    let view = initial_view()
    let running = false
    let sequence = 0
    let pending = false
    let dirty = false
    const pause = () => {
      running = false
      play.textContent = 'Run 24 frames'
      progress.textContent = ''
    }
    const request = () => {
      if (pending) { dirty = true; return }
      if (frame || lifetime.signal.aborted) return
      frame = requestAnimationFrame(() => {
        frame = 0
        if (!scene) return
        try {
          if (running) {
            sequence++
            view.shoulder = deformation(sequence, Number(rate.value))
            view.yaw += Math.PI / 72
            progress.textContent = `${sequence} / 24`
          }
          const start = performance.now()
          scene.draw(context.getCurrentTexture(), view)
          const elapsed = performance.now() - start
          report.textContent = view.compare
            ? `${view.population || 1} per method · ${view.sides * 9} triangles per mesh · analytic builds: ${scene.generations} · extractions: ${scene.extractions} · right: no crystal mesh · ${elapsed.toFixed(2)} ms CPU submission`
            : `${view.copies} × ${view.sides * 9} triangles · ${scene.generations} mesh build${scene.generations === 1 ? '' : 's'} · 48 B upload · ${elapsed.toFixed(2)} ms CPU submission`
          if (running) {
            if (sequence === 24) {
              running = false
              play.textContent = 'Run 24 frames'
            }
            // Never queue a whole animation behind a slower GPU.
            pending = true
            void device.queue.onSubmittedWorkDone().then(() => {
              pending = false
              if (running || dirty) request()
              dirty = false
            }, fail)
          }
        } catch { fail() }
      })
    }
    const adjust = (dx: number, dy: number) => {
      view.yaw += dx
      view.pitch = Math.max(.12, Math.min(.8, view.pitch + dy))
      request()
    }
    canvas.addEventListener('pointerdown', event => canvas.setPointerCapture(event.pointerId), options)
    canvas.addEventListener('pointermove', event => {
      if (canvas.hasPointerCapture(event.pointerId)) adjust(event.movementX / 120, event.movementY / 160)
    }, options)
    canvas.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(event.key)) return
      event.preventDefault()
      adjust(event.key === 'ArrowLeft' ? -.1 : event.key === 'ArrowRight' ? .1 : 0,
             event.key === 'ArrowUp' ? .05 : event.key === 'ArrowDown' ? -.05 : 0)
    }, options)
    cut.addEventListener('change', () => { view.sides = Number(cut.value); request() }, options)
    zoom.addEventListener('input', () => { view.zoom = Number(zoom.value) / 100; request() }, options)
    copies.addEventListener('change', () => { view.copies = copies.checked ? 3 : 1; request() }, options)
    compare.addEventListener('change', () => {
      view.compare = compare.checked
      labels.hidden = !view.compare
      copies.disabled = view.compare
      request()
    }, options)
    const update_grid = () => {
      pause()
      view.shoulder = 0
      view.population = handful.checked ? Number(population.value) : 0
      title.textContent = handful.checked ? 'A Handful of Rubies' : 'A crystal on the table'
      changes.hidden = !handful.checked
      if (population.parentElement) population.parentElement.hidden = !handful.checked
      if (size.parentElement) size.parentElement.hidden = !handful.checked
      zoom.disabled = compare.disabled = handful.checked
      view.compare = handful.checked || compare.checked
      copies.disabled = view.compare
      labels.hidden = !view.compare
      if (view.population) {
        const limit = grid(view.population).limit
        const clamped = Number(size.value) > limit
        size.max = String(limit)
        view.pixels = Number(size.value)
        pixels.textContent = `${view.pixels} px${clamped ? ' · reduced to fit' : ''}`
      }
      request()
    }
    handful.addEventListener('change', update_grid, options)
    area.addEventListener('change', () => {
      if (!area.value) return
      population.value = area.value
      size.max = String(grid(Number(area.value)).limit)
      size.value = String(400 / Math.sqrt(Number(area.value)))
      update_grid()
    }, options)
    const manual = () => { area.value = ''; update_grid() }
    population.addEventListener('change', manual, options)
    size.addEventListener('input', manual, options)
    rate.addEventListener('change', update_grid, options)
    play.addEventListener('click', () => {
      if (running) { pause(); return }
      sequence = 0
      running = true
      play.textContent = 'Stop'
      request()
    }, options)
    const restore = () => {
      labels.hidden = true
      copies.disabled = false
      compare.checked = false
      view = initial_view()
      cut.value = String(view.sides)
      zoom.value = String(view.zoom * 100)
      copies.checked = false
      handful.checked = false
      area.value = ''
      population.value = '100'
      size.max = '42'
      size.value = '40'
      rate.value = '0'
      update_grid()
    }
    reset.addEventListener('click', restore, options)
    window.addEventListener('pagehide', stop, options)
    restore()
    return stop
  } catch (error) {
    stop()
    throw error
  }
}

const canvas = document.querySelector('#ruby')
const report = document.querySelector('#report')
if (canvas instanceof HTMLCanvasElement && report instanceof HTMLOutputElement)
  void mount_crystal(canvas, report).catch(error => {
    report.textContent = error instanceof Error ? error.message : 'Unable to initialize WebGPU'
  })
