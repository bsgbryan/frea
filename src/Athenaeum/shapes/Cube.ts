import mesh from '@/Athenaeum/shaders/compute/Cube/mesh.wgsl'

import shared    from '@/Athenaeum/shaders/compute/Cube/cull/shared.wgsl'
import subgroup  from '@/Athenaeum/shaders/compute/Cube/cull/subgroup.wgsl'
import workgroup from '@/Athenaeum/shaders/compute/Cube/cull/workgroup.wgsl'

import fragment from '@/Athenaeum/shaders/fragment/Cube.wgsl'
import vertex   from '@/Athenaeum/shaders/vertex/Cube.wgsl'

import Xenon from "@/Xenon"

import { frustum_planes } from '@/Athenaeum/helpers'

export default () => {
  const grid = 140
  const instances = grid * grid * grid
  const resetIndirectData = new Uint32Array([36, 0, 0, 0])
  
  const indirectBuffer = Xenon.device.createBuffer({
    size: 16, // 4 x uint32: [vertexCount, instanceCount, firstVertex, firstInstance]
    usage:
      GPUBufferUsage.STORAGE  |
      GPUBufferUsage.INDIRECT |
      GPUBufferUsage.COPY_DST |
      GPUBufferUsage.COPY_SRC
  })

  const statsStagingBuffer = Xenon.device.createBuffer({
    size: 4,
    usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
  })
  
  const cubeBuffer = Xenon.device.createBuffer({
    size: 36 * 48,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX,
  })

  const instanceBuffer = Xenon.device.createBuffer({
    size: instances * 48,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX,
  })

  const uniformBufferSize = 16 + (6 * 16)
  const simUniformBuffer = Xenon.device.createBuffer({
    size:  uniformBufferSize,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  })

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

  const simData   = new ArrayBuffer (uniformBufferSize)
  const simFloats = new Float32Array(simData)
  const simUints  = new Uint32Array (simData)
  simUints[1] = instances
  simUints[2] = grid

  const workgroups = Math.ceil(instances / 64)

  let isReadingStats = false
  let visibleCubes = instances
  let lastFrameTime = performance.now()
  let smoothed = 16.67

  return (delta: number) => {
    const dt = delta - lastFrameTime
    lastFrameTime = delta
    smoothed = (smoothed * 0.9) + (dt * 0.1)
    simFloats[0] = delta * .001
    frustum_planes(Xenon.view_projection_matrix, simFloats, 4) // Write 24 floats starting at index 4
    Xenon.device.queue.writeBuffer(simUniformBuffer, 0, simFloats)
    Xenon.device.queue.writeBuffer(  indirectBuffer, 0, resetIndirectData)

    const encoder = Xenon.device.createCommandEncoder()

    const cullPass = encoder.beginComputePass()
    cullPass.setPipeline(cullPipeline)
    cullPass.setBindGroup(0, cullBindGroup)
    cullPass.dispatchWorkgroups(workgroups)
    cullPass.end()

    const canCopyStats = !isReadingStats && statsStagingBuffer.mapState === 'unmapped'
    if (canCopyStats) {
      encoder.copyBufferToBuffer(
        indirectBuffer, 4,       // source, sourceOffset (skip vertexCount)
        statsStagingBuffer, 0,   // destination, destinationOffset
        4                        // size in bytes (1 x u32)
      )
    }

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

    if (canCopyStats) {
      isReadingStats = true
      statsStagingBuffer.mapAsync(GPUMapMode.READ).then(() => {
        const view = new Uint32Array(statsStagingBuffer.getMappedRange())
        visibleCubes = view[0]

        statsStagingBuffer.unmap()
        isReadingStats = false
      }).catch(() => {
        isReadingStats = false
      })
    }
  
    const culled = instances - visibleCubes

    return {
      culled,
      fps: (1000 / smoothed).toFixed(0),
      instances,
      percent: ((culled / instances) * 100).toFixed(1)
    }
  }
}
