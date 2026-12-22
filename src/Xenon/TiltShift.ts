import code from '@/Xenon/tilt_shift.wgsl'
import { focus_band, type Subject } from '@/Xenon/focus'

/** One device and presentation format. Submit each frame before encoding the next. */
export default class TiltShift {
  readonly #params = new Float32Array(4)
  readonly #uniform: GPUBuffer
  readonly #horizontal: GPURenderPipeline
  readonly #vertical: GPURenderPipeline
  readonly #sampler: GPUSampler
  readonly #device: GPUDevice
  readonly #format: GPUTextureFormat
  #targets: ReturnType<TiltShift['allocate']> | undefined
  #disposed = false
  #pending = false

  constructor(device: GPUDevice, format: GPUTextureFormat) {
    this.#device = device
    this.#format = format
    const module = device.createShaderModule({ code, label: 'Tilt shift' })
    const pipeline = (entryPoint: string) => device.createRenderPipeline({
      layout: 'auto',
      vertex: { module, entryPoint: 'triangle' },
      fragment: { module, entryPoint, targets: [{ format }] },
    })
    this.#horizontal = pipeline('horizontal')
    this.#vertical = pipeline('vertical')
    this.#sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    this.#uniform = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  }

  private allocate(width: number, height: number) {
    const surface = (pipeline: GPURenderPipeline) => {
      const texture = this.#device.createTexture({
        size: [width, height], format: this.#format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      })
      const view = texture.createView()
      const group = this.#device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: view },
          { binding: 1, resource: this.#sampler },
          { binding: 2, resource: { buffer: this.#uniform } },
        ],
      })
      return { texture, view, group }
    }
    return { scene: surface(this.#horizontal), scratch: surface(this.#vertical) }
  }

  /** Null means draw directly to the destination. Never reuse a previous subject. */
  begin(width: number, height: number, subject: Subject | null) {
    if (this.#disposed) throw new Error('TiltShift disposed')
    this.#pending = false
    if (!focus_band(subject, this.#params)) return null
    const limit = this.#device.limits.maxTextureDimension2D
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
        width > limit || height > limit || width * height > 4096 * 2160) return null
    const scene = this.#targets?.scene.texture
    if (!scene || scene.width !== width || scene.height !== height) {
      this.#release()
      this.#targets = this.allocate(width, height)
    }
    this.#device.queue.writeBuffer(this.#uniform, 0, this.#params)
    this.#pending = true
    return this.#targets.scene
  }

  /** Encode after the scene pass and before overlays, without a queue round trip. */
  finish(encoder: GPUCommandEncoder, destination: GPUTextureView) {
    if (!this.#pending || !this.#targets) throw new Error('TiltShift requires a scene')
    this.#pending = false
    const { scene, scratch } = this.#targets
    this.#draw(encoder, this.#horizontal, scene.group, scratch.view)
    this.#draw(encoder, this.#vertical, scratch.group, destination)
  }

  #draw(encoder: GPUCommandEncoder, pipeline: GPURenderPipeline, group: GPUBindGroup, view: GPUTextureView) {
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }] })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, group)
    pass.draw(3)
    pass.end()
  }

  #release() {
    this.#targets?.scene.texture.destroy()
    this.#targets?.scratch.texture.destroy()
    this.#targets = undefined
  }

  dispose() {
    if (this.#disposed) return
    this.#disposed = true
    this.#release()
    this.#uniform.destroy()
  }
}
