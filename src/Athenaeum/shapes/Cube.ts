// import { Transform } from "../types"

import compute  from '@/Athenaeum/shaders/compute/Cube.wgsl'
import fragment from '@/Athenaeum/shaders/fragment/Cube.wgsl'
import vertex   from '@/Athenaeum/shaders/vertex/Cube.wgsl'

import Xenon from "@/Xenon"
import { attachment } from "@/Xenon/config"

// type CubeParams = {
//   transform: Transform
//   device:    GPUDevice
// }

export default () => {
  const cubeBuffer = Xenon.device.createBuffer({
    size: 36 * 48,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX,
  })

  const timeBuffer = Xenon.device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  })

  const computePipeline = Xenon.device.createComputePipeline({
    layout: 'auto',
    compute: {
      module: Xenon.device.createShaderModule({ code: compute }),
      entryPoint: 'main',
    },
  })

  const computeBindGroup = Xenon.device.createBindGroup({
    layout: computePipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: cubeBuffer } },
      { binding: 1, resource: { buffer: timeBuffer } },
    ],
  })

  const fragmentModule = Xenon.device.createShaderModule({ code: fragment })
  const vertexModule   = Xenon.device.createShaderModule({ code: vertex })
  const renderPipeline = Xenon.device.createRenderPipeline({
    layout: 'auto',
    vertex: {
      module: vertexModule,
      entryPoint: 'main',
      buffers: [{
        arrayStride: 48, // 3 * vec4<f32>
        attributes: [
          { shaderLocation: 0, offset: 0,  format: 'float32x4' }, // position
          { shaderLocation: 1, offset: 16, format: 'float32x4' }, // normal
          { shaderLocation: 2, offset: 32, format: 'float32x4' }, // color
        ],
      }],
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
      cullMode: 'back', // Works because our compute shader used CCW winding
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

  return (delta: number) => {
    const timeSeconds = delta * .001
    Xenon.device.queue.writeBuffer(timeBuffer, 0, new Float32Array([timeSeconds]))

    const encoder = Xenon.device.createCommandEncoder()

    const computePass = encoder.beginComputePass()
    computePass.setPipeline(computePipeline)
    computePass.setBindGroup(0, computeBindGroup)
    computePass.dispatchWorkgroups(1)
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
    renderPass.draw(36)
    renderPass.end()

    return encoder.finish()
  }
}
