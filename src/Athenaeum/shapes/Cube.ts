import fragment from '@/Athenaeum/shaders/fragment/Cube.wgsl'
import instance from '@/Athenaeum/shaders/compute/Cube/instances.wgsl'
import mesh     from '@/Athenaeum/shaders/compute/Cube/mesh.wgsl'
import vertex   from '@/Athenaeum/shaders/vertex/Cube.wgsl'

import Xenon from "@/Xenon"

export default () => {
  const grid = 140
  const instances = grid * grid * grid
  console.log(`Rendering ${instances} instances!`)
  const cubeBuffer = Xenon.device.createBuffer({
    size: 36 * 48,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX,
  })

  const instanceBuffer = Xenon.device.createBuffer({
    size: instances * 48,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX,
  })

  const simUniformBuffer = Xenon.device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  })

  const computePipeline = Xenon.device.createComputePipeline({
    layout: 'auto',
    compute: {
      module: Xenon.device.createShaderModule({ code: mesh }),
      entryPoint: 'main',
    },
  })
  const meshUniforms = Xenon.device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM })
  const computeBindGroup = Xenon.device.createBindGroup({
    layout: computePipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: cubeBuffer } },
      { binding: 1, resource: { buffer: meshUniforms } },
    ],
  })

  const initEncoder = Xenon.device.createCommandEncoder()
  const initPass = initEncoder.beginComputePass()
  initPass.setPipeline(computePipeline)
  initPass.setBindGroup(0, computeBindGroup)
  initPass.dispatchWorkgroups(1)
  initPass.end()
  Xenon.device.queue.submit([initEncoder.finish()])

  const instancePipeline = Xenon.device.createComputePipeline({
    layout: 'auto',
    compute: {
      module: Xenon.device.createShaderModule({ code: instance }),
      entryPoint: 'main',
    },
  })

  const instanceBindGroup = Xenon.device.createBindGroup({
    layout: instancePipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: instanceBuffer } },
      { binding: 1, resource: { buffer: simUniformBuffer } },
    ],
  })

  const fragmentModule = Xenon.device.createShaderModule({ code: fragment })
  const vertexModule   = Xenon.device.createShaderModule({ code: vertex })
  const renderPipeline = Xenon.device.createRenderPipeline({
    layout: 'auto',
    vertex: {
      module: vertexModule,
      entryPoint: 'main',
      buffers: [
        // Slot 0: Per-vertex base cube geometry
        {
          arrayStride: 48,
          stepMode: 'vertex',
          attributes: [
            { shaderLocation: 0, offset:  0, format: 'float32x4' }, // local position
            { shaderLocation: 1, offset: 16, format: 'float32x4' }, // local normal
          ],
        },
        // Slot 1: Per-instance transforms & colors
        {
          arrayStride: 48,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 2, offset:  0, format: 'float32x4' }, // position and scale
            { shaderLocation: 3, offset: 16, format: 'float32x4' }, // rotation angles
            { shaderLocation: 4, offset: 32, format: 'float32x4' }, // color
          ],
        },
      ],
    },
    fragment: {
      module: fragmentModule,
      entryPoint: 'main',
      // TODO Look at moving this out of here and into Xenon somehow
      targets: [{ format: navigator.gpu.getPreferredCanvasFormat() }],
    },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'cw',
      cullMode: 'back',
    },
    depthStencil: {
      depthWriteEnabled: true,
      depthCompare: 'less',
      format: 'depth24plus',
    },
  })

  const renderBindGroup = Xenon.device.createBindGroup({
    layout: renderPipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: Xenon.primary_camera.buffer } },
    ],
  })

  const simData = new ArrayBuffer(16)
  const simFloatView = new Float32Array(simData)
  const simUintView = new Uint32Array(simData)
  simUintView[1] = instances
  simUintView[2] = grid

  const workgroups = Math.ceil(instances / 64)

  return (delta: number) => {
    simFloatView[0] = delta * .001
    Xenon.device.queue.writeBuffer(simUniformBuffer, 0, new Float32Array(simFloatView))

    const encoder = Xenon.device.createCommandEncoder()

    const computePass = encoder.beginComputePass()
    computePass.setPipeline(instancePipeline)
    computePass.setBindGroup(0, instanceBindGroup)
    computePass.dispatchWorkgroups(workgroups)
    computePass.end()

    const ca = { ...Xenon.color_attachment[0] }
    ca.loadOp = 'load'

    const ds = { ...Xenon.depth_stencil }
    ds.depthLoadOp = 'load'

    const renderPass = encoder.beginRenderPass({
      colorAttachments:       [ca],
      depthStencilAttachment: ds,
    })

    renderPass.setPipeline(renderPipeline)
    renderPass.setBindGroup(0, renderBindGroup)
    renderPass.setVertexBuffer(0, cubeBuffer)
    renderPass.setVertexBuffer(1, instanceBuffer)
    renderPass.draw(36, instances)
    renderPass.end()

    return encoder.finish()
  }
}
