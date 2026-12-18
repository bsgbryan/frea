import fragment  from '@/Athenaeum/shaders/fragment/Cube.wgsl'
import shared    from '@/Athenaeum/shaders/compute/Cube/cull/shared.wgsl'
import subgroup  from '@/Athenaeum/shaders/compute/Cube/cull/subgroup.wgsl'
import workgroup from '@/Athenaeum/shaders/compute/Cube/cull/workgroup.wgsl'
import instance  from '@/Athenaeum/shaders/compute/Cube/instances.wgsl'
import mesh      from '@/Athenaeum/shaders/compute/Cube/mesh.wgsl'
import vertex    from '@/Athenaeum/shaders/vertex/Cube.wgsl'

import Xenon from "@/Xenon"

import { frustum_planes } from "@/Athenaeum/helpers"

export default () => {
  const grid = 140
  const instances = grid * grid * grid
  const resetIndirectData = new Uint32Array([36, 0, 0, 0])
  
  const indirectBuffer = Xenon.device.createBuffer({
    size: 16, // 4 x uint32: [vertexCount, instanceCount, firstVertex, firstInstance]
    usage:
      GPUBufferUsage.STORAGE  |
      GPUBufferUsage.INDIRECT |
      GPUBufferUsage.COPY_DST
  })
  
  const cubeBuffer = Xenon.device.createBuffer({
    size: 36 * 48,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX,
  })

  const instanceBuffer = Xenon.device.createBuffer({
    size: instances * 48,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX,
  })

  const simUniformBuffer = Xenon.device.createBuffer({
    size: 112,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  })

  // This culling code isn't actually used - I'm just keeping it here so it isnt lost
  // I'll remove it later
  const supports_subgroups = Xenon.available_features.includes('subgroups')
  const cull = supports_subgroups ? `enable subgroups;\n\n${shared}\n\n${subgroup}` : `${shared}\n\n${workgroup}`

  const cullPipeline = Xenon.device.createComputePipeline({
    layout: 'auto',
    compute: {
      module: Xenon.device.createShaderModule({ code: cull }),
      entryPoint: supports_subgroups ? 'subgroup_main' : 'workgroup_main',
    },
  })

  const cullBindGroup = Xenon.device.createBindGroup({
    layout: cullPipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: instanceBuffer } },
      { binding: 1, resource: { buffer: indirectBuffer } },
      { binding: 2, resource: { buffer: simUniformBuffer } },
    ],
  });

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

  const simData   = new ArrayBuffer(16)
  const simFloats = new Float32Array(simData)
  const simUints  = new Uint32Array(simData)
  simUints[1] = instances
  simUints[2] = grid

  const workgroups = Math.ceil(instances / 64)

  let lastFrameTime = performance.now()
  let smoothed = 16.67

  return (delta: number) => {
    const dt = delta - lastFrameTime
    lastFrameTime = delta
    smoothed = (smoothed * 0.9) + (dt * 0.1)
    simFloats[0] = delta * .001
    frustum_planes(Xenon.primary_camera.buffer, simFloats, 4); // Write 24 floats starting at index 4
    Xenon.device.queue.writeBuffer(simUniformBuffer, 0, new Float32Array(simFloats))
    Xenon.device.queue.writeBuffer(indirectBuffer,   0, resetIndirectData)

    const encoder = Xenon.device.createCommandEncoder()

    const cullPass = encoder.beginComputePass()
    cullPass.setPipeline(cullPipeline)
    cullPass.setBindGroup(0, cullBindGroup)
    cullPass.dispatchWorkgroups(workgroups)
    cullPass.end()

    const instancePass = encoder.beginComputePass()
    instancePass.setPipeline(instancePipeline)
    instancePass.setBindGroup(0, instanceBindGroup)
    instancePass.dispatchWorkgroups(workgroups)
    instancePass.end()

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
    renderPass.drawIndirect(indirectBuffer, 0)
    renderPass.end()

    Xenon.device.queue.submit([encoder.finish()])
  
    return {
      debug: {
        instances,
        fps: (1000 / smoothed).toFixed(0),
      }
    }
  }
}
