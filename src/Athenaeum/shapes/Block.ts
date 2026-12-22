import code from '@/Athenaeum/shaders/compute/Block.wgsl'

export default class Block {
  /** Run the scratch experiment once, not on Xenon's render callback path. */
  static async init(name: string, device: GPUDevice | undefined): Promise<Float32Array> {
    if (!device) throw new Error('Block requires an initialized GPU device')
    const input = new Float32Array([1, 3, 5])
    const size = input.byteLength
    const pipeline = await device.createComputePipelineAsync({
      label: `Shape::Block::${name}`,
      layout: 'auto',
      compute: { module: device.createShaderModule({ code }), entryPoint: 'computeSomething' },
    })
    const data = device.createBuffer({
      size,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    })
    let reader: GPUBuffer | undefined
    try {
      reader = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
      device.queue.writeBuffer(data, 0, input)
      const encoder = device.createCommandEncoder()
      const pass = encoder.beginComputePass()
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: data } }],
      }))
      pass.dispatchWorkgroups(input.length)
      pass.end()
      encoder.copyBufferToBuffer(data, 0, reader, 0, size)
      device.queue.submit([encoder.finish()])
      await reader.mapAsync(GPUMapMode.READ)
      return new Float32Array(reader.getMappedRange()).slice()
    } finally {
      reader?.destroy()
      data.destroy()
    }
  }
}
