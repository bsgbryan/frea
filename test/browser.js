import TiltShift from '../src/Xenon/TiltShift.ts'
import { captain_study } from '../scratch/captain.ts'
import Cube from '../src/Athenaeum/meshes/Cube.ts'
import Block from '../src/Athenaeum/shapes/Block.ts'
import vertex from '../src/Athenaeum/shaders/vertex/PositionBasedGradient.wgsl'
import fragment from '../src/Athenaeum/shaders/fragment/SingleColor.wgsl'

function check(condition, message) {
  if (!condition) throw new Error(message)
}

async function probe(flags, save) {
  const worker = new Worker('worker.js')
  let timer
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('worker timeout')), 5000)
      worker.onerror = () => reject(new Error('worker startup'))
      worker.onmessage = event => resolve(event.data)
      worker.postMessage({ flags, save }, save ? [save] : [])
      check(!save || save.byteLength === 0, 'checkpoint still owned by sender')
    })
  } finally {
    clearTimeout(timer)
    worker.terminate()
  }
}

async function histories() {
  check(await probe(1, new ArrayBuffer(63)) === 'checkpoint length', 'short checkpoint accepted')
  const rows = []
  for (const flags of [1, 0, 3, 5]) {
    const first = await probe(flags)
    check(Array.isArray(first) && first.length === 1, 'initial boundary')
    const restored = await probe(flags, first[0].slice(0, 64))
    check(Array.isArray(restored) && restored.length === 3, 'restored boundaries')
    rows.push([first[0], ...restored].map(record => Array.from(new Uint8Array(record))))
  }
  return rows
}

// A 9×9 target puts the middle sample exactly at the center of a face.
// Keep the 256-byte copy pitch separate from the actual row width.
async function draw(device) {
  const origin = { x: 0, y: 0, z: 0 }
  const mesh = Cube({ ...origin, z: .5 }, { x: 1, y: 1, z: .5 }, origin)
  check(mesh.byteLength === 432, 'mesh size')
  const resources = []
  function buffer(size, usage) {
    const item = device.createBuffer({ size, usage })
    resources.push(item)
    return item
  }
  try {
    const positions = buffer(mesh.byteLength, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST)
    const uniforms = buffer(80, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST)
    const pixels = buffer(256 * 9, GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ)
    device.queue.writeBuffer(positions, 0, mesh)
    device.queue.writeBuffer(uniforms, 0, new Float32Array([
      1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1, 9,9,0,0,
    ]))
    const format = 'rgba8unorm'
    const target = device.createTexture({ size: [9, 9], format,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
    resources.push(target)
    const pipeline = await device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module: device.createShaderModule({ code: vertex }), entryPoint: 'main',
        buffers: [{ arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] }] },
      fragment: { module: device.createShaderModule({ code: fragment }), entryPoint: 'main', targets: [{ format }] },
      primitive: { topology: 'triangle-list', frontFace: 'cw', cullMode: 'back' },
    })
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginRenderPass({ colorAttachments: [{
      view: target.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0,0,0,1],
    }] })
    pass.setPipeline(pipeline)
    pass.setVertexBuffer(0, positions)
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: uniforms } }],
    }))
    pass.draw(mesh.length / 3)
    pass.end()
    encoder.copyTextureToBuffer({ texture: target }, { buffer: pixels, bytesPerRow: 256 }, [9, 9])
    device.queue.submit([encoder.finish()])
    await pixels.mapAsync(GPUMapMode.READ)
    const rgba = new Uint8Array(pixels.getMappedRange())
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 9; x++) {
        const offset = 256 * y + x * 4
        const inside = Math.abs(x - 4) <= 2 && Math.abs(y - 4) <= 2
        const expected = inside ? [(x + .5) / 9, (8.5 - y) / 9, .625, 1] : [0,0,0,1]
        // Allow one UNORM code for interpolation and conversion rounding.
        for (let c = 0; c < 4; c++)
          check(Math.abs(rgba[offset + c] - expected[c] * 255) <= 1, `pixel ${x},${y} channel ${c}: ${rgba[offset+c]}`)
      }
  } finally {
    for (const resource of resources) resource.destroy()
  }
}

async function lens_frame(device, lens, canvas, subject) {
  const { width, height } = canvas
  const scene = lens.begin(width, height, subject)
  check(scene, 'lens unavailable')
  const context = canvas.getContext('2d')
  const source = context.getImageData(0, 0, width, height)
  const pitch = Math.ceil(width / 64) * 256
  const target = device.createTexture({ size: [width, height], format: 'rgba8unorm',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
  const buffer = device.createBuffer({ size: pitch * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
  try {
    device.queue.writeTexture({ texture: scene.texture }, source.data, { bytesPerRow: width * 4 }, [width, height])
    const encoder = device.createCommandEncoder()
    lens.finish(encoder, target.createView())
    encoder.copyTextureToBuffer({ texture: target }, { buffer, bytesPerRow: pitch }, [width, height])
    device.queue.submit([encoder.finish()])
    await buffer.mapAsync(GPUMapMode.READ)
    const bytes = new Uint8Array(buffer.getMappedRange())
    const output = context.createImageData(width, height)
    for (let y = 0; y < height; y++)
      output.data.set(bytes.subarray(y * pitch, y * pitch + width * 4), y * width * 4)
    return output
  } finally {
    target.destroy()
    buffer.destroy()
  }
}

async function focus_checks(device) {
  const pattern = document.createElement('canvas')
  pattern.width = 127
  pattern.height = 101
  const ctx = pattern.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 127, 101)
  ctx.fillStyle = 'black'
  for (let x = 0; x < 127; x += 2) ctx.fillRect(x, 0, 1, 101)
  const start = performance.now()
  for (let cycle = 0; cycle < 2; cycle++) {
    const lens = new TiltShift(device, 'rgba8unorm')
    try {
      const subject = { x: .5, y: .25, half_width: .02, half_height: .02 }
      check(!lens.begin(0, 101, subject) && !lens.begin(4096, 2161, subject), 'lens capacity')
      for (let i = 0; i < 8; i++) {
        subject.y = i % 2 ? .75 : .25
        const { data } = await lens_frame(device, lens, pattern, subject)
        const at = (x, y) => data[(y * 127 + x) * 4]
        const y = i % 2 ? 75 : 25
        check(at(63,y) === 255 && at(64,y) === 0, 'soft subject')
        check(Math.abs(at(63,100-y) - 128) <= 1, 'old focus retained')
        check(at(9,y+5) === 255 && at(117,y-5) === 255 && at(117,y+5) < 254, 'wrong tilt')
      }
      check(lens.begin(127,101,null) === null, 'hidden subject')
      let stale = false
      try { lens.finish() } catch (e) { stale = e.message === 'TiltShift requires a scene' }
      check(stale, 'stale lens pass')
      const { canvas, subject: captain } = captain_study()
      const output = await lens_frame(device, lens, canvas, captain)
      const brush = canvas.getContext('2d')
      const input = brush.getImageData(0,0,1200,750).data
      for (let y = 270; y < 400; y++) {
        const offset = (y * 1200 + 610) * 4
        check(output.data.subarray(offset,offset+360).every((v,j) => v === input[offset+j]), 'captain softened')
      }
      check(output.data.some((v,i) => Math.abs(v-input[i]) > 20), 'missing blur')
      brush.putImageData(output,0,0)
      if (cycle) window.captain_preview = canvas
    } finally {
      lens.dispose()
      lens.dispose()
    }
    let stopped = false
    try { lens.begin(1,1,null) } catch (e) { stopped = e.message === 'TiltShift disposed' }
    check(stopped, 'disposed lens')
  }
  return performance.now() - start
}

async function graphics() {
  const adapter = await navigator.gpu?.requestAdapter()
  check(adapter, 'WebGPU adapter unavailable')
  const device = await adapter.requestDevice()
  try {
    const failure = await Block.init('missing', undefined).then(() => '', error => error.message)
    check(failure === 'Block requires an initialized GPU device', 'device diagnostic')
    device.pushErrorScope('validation')
    const samples = []
    for (let i = 0; i < 9; i++) {
      const start = performance.now()
      const result = await Block.init('validation', device)
      check(result.join(',') === '2,6,10', 'compute readback')
      await draw(device)
      if (i) samples.push(performance.now() - start)
    }
    const focus_ms = await focus_checks(device)
    check(!await device.popErrorScope(), 'WebGPU validation error')
    return { samples, focus_ms }
  } finally {
    device.destroy()
  }
}

window.run_checks = async () => ({ rows: await histories(), ...await graphics() })
