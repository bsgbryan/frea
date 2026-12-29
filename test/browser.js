import { Crystal, initial_view, deformation, grid } from '../scratch/crystal.ts'
import { Cavern, clear_ground, entrance, snapshot, walk } from '../scratch/cavern.ts'
import { Gallery, family_view } from '../scratch/gallery.ts'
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

async function crystal_checks(device) {
  const start = performance.now()
  function rejects(action, reason) {
    try { action() } catch (error) { check(error.message === reason, 'wrong crystal diagnostic'); return }
    throw new Error('missing crystal diagnostic')
  }
  rejects(() => grid(1001), 'Invalid ruby population')
  rejects(() => deformation(25, 1), 'Invalid ruby sequence')
  rejects(() => deformation(0, 2), 'Invalid ruby sequence')
  check(deformation(5, 6) === 0 && deformation(6, 6) === .034 && deformation(24, 1) === 0, 'wrong shoulder phase')
  rejects(() => new Crystal(device, 'rgba8unorm', 1153, 720), 'Invalid crystal surface')
  for (const width of [192, 1152]) {
    const height = width * 5 / 8
    const target = device.createTexture({ size: [width, height], format: 'rgba8unorm',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
    const buffer = device.createBuffer({ size: width * height * 4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    const crystal = new Crystal(device, 'rgba8unorm', width, height)
    const view = initial_view()
    const frame = async (background = true) => {
      crystal.draw(target, view, background)
      const encoder = device.createCommandEncoder()
      encoder.copyTextureToBuffer({ texture: target }, { buffer, bytesPerRow: width * 4 }, [width, height])
      device.queue.submit([encoder.finish()])
      await buffer.mapAsync(GPUMapMode.READ)
      const pixels = new Uint8ClampedArray(buffer.getMappedRange()).slice()
      buffer.unmap()
      return pixels
    }
    try {
      for (const bad of [{ sides: 19 }, { pitch: NaN }, { zoom: 0 }, { copies: 4 }, { yaw: Infinity }])
        rejects(() => crystal.draw(target, { ...view, ...bad }), 'Invalid crystal view')
      const first = await frame()
      const middle = (height / 2 * width + width / 2) * 4
      check(first[middle] > first[middle + 1] + 50 && first[middle + 3] === 255, 'missing ruby center')
      const compare = async () => {
        view.compare = true
        const pixels = await frame()
        const stride = width / 3
        // The central body of the analytic cut is inside every silhouette
        // at these poses. Compare corresponding samples, not the sunset.
        let similar = 0, total = 0
        for (let y = Math.floor(height * .48); y < height * .64; y++) {
          for (let x = Math.floor(stride * .35); x < stride * .65; x++) {
            const at = (y * width + x) * 4
            for (const column of [1, 2]) {
              const other = at + column * stride * 4
              check(pixels[other] > pixels[other+1] + 40, 'missing comparison crystal')
              if (Math.abs(pixels[at] - pixels[other]) < 12) similar++
              total++
            }
          }
        }
        check(similar > total * .94, 'comparison facets differ')
        return pixels
      }
      if (width === 1152) {
        const preview = document.createElement('canvas')
        preview.width = width
        preview.height = height
        preview.getContext('2d').putImageData(new ImageData(first, width, height), 0, 0)
        window.crystal_preview = preview
        const comparison = preview.cloneNode()
        comparison.getContext('2d').putImageData(new ImageData(await compare(), width, height), 0, 0)
        window.comparison_preview = comparison
        window.coverage = []
        for (const [population, pixels] of [[1,400],[4,200],[16,100],[64,50],[256,25]]) {
          Object.assign(view, { population, pixels })
          const mask = await frame(false)
          const counts = [0,0,0]
          for (let p = 0; p < width * height; p++)
            if (mask[p*4+3]) counts[Math.floor((p % width) / 384)]++
          check(counts.every(n => n > 60000 && n < 100000), 'missing coverage')
          check(Math.max(...counts) - Math.min(...counts) < counts[0] * .02, 'area methods disagree')
          window.coverage.push(counts)
        }
        const reference = window.coverage[0][0]
        check(window.coverage.flat().every(n => Math.abs(n-reference) < reference * .05), 'unequal area')
        view.population = 0
        for (const bad of [{ population: 1001 }, { population: -1 }])
          rejects(() => crystal.draw(target, { ...view, ...bad }), 'Invalid ruby population')
        for (const bad of [{ pixels: 15 }, { pixels: 3 }, { pixels: NaN }, { shoulder: .035 }, { compare: false }])
          rejects(() => crystal.draw(target, { ...view, population: 1000, pixels: 12, ...bad }), 'Invalid ruby grid')
        // Deliberately independent of grid(): check actual occupancy, including
        // the four empty cells in the final row of the hundred-stone tray.
        for (const [population, columns, rows, pixels] of [[1,1,1,560], [10,2,5,112], [1000,25,40,14], [100,8,13,40]]) {
          Object.assign(view, { population, pixels })
          const image = await frame()
          for (let id = 0; id < rows * columns; id++) {
            const x = Math.floor((id % columns + .5) * 384 / columns)
            const y = Math.floor((Math.floor(id / columns) + .5) * 720 / rows)
            for (let bank = 0; bank < 3; bank++) {
              const at = (y * width + bank * 384 + x) * 4
              check((image[at] > image[at+1] + 45) === (id < population), 'wrong ruby occupancy')
            }
          }
          if (population === 100) {
            const tray = preview.cloneNode()
            tray.getContext('2d').putImageData(new ImageData(image, width, height), 0, 0)
            window.handful_preview = tray
          }
        }
        // Compare full masks, including the silhouette, at a steep viewing angle.
        view.population = 1
        view.pixels = 480
        view.pitch = .8
        const tilted = await frame()
        const red = at => tilted[at] > tilted[at+1] + 45
        for (const bank of [1, 2]) {
          let union = 0, mismatch = 0
          for (let y = 0; y < height; y++) for (let x = 3; x < 381; x++) {
            const at = (y * width + x) * 4
            const a = red(at), b = red(at + bank * 384 * 4)
            if (a || b) union++
            if (a !== b) mismatch++
          }
          check(union > 50000 && mismatch < union * .01, 'tilted silhouette mismatch')
        }
        view.pitch = initial_view().pitch
        check(crystal.generations === 1 && crystal.extractions === 1, 'layout rebuilt geometry')
        view.population = 10
        view.pixels = 96
        const resting = await frame()
        for (const [interval, expected] of [[0,0],[6,4],[1,24]]) {
          const builds = crystal.generations, extracts = crystal.extractions
          for (let step = 1; step <= 24; step++) {
            crystal.draw(target, { ...view, yaw: view.yaw + step * Math.PI / 72, shoulder: deformation(step, interval) })
            if (step % 6 === 0) await device.queue.onSubmittedWorkDone()
          }
          check(crystal.generations - builds === expected && crystal.extractions - extracts === expected, 'wrong rebuild cadence')
        }
        view.shoulder = .034
        const grown = await frame()
        for (let bank = 0; bank < 3; bank++) {
          let changes = 0
          for (let y = 20; y < 54; y++) for (let x = 78; x < 114; x++) {
            const at = (y * width + bank * 384 + x) * 4
            if (Math.abs(resting[at] - grown[at]) > 20) changes++
          }
          check(changes > 5, 'shoulder failed to change')
        }
        Object.assign(view, initial_view())
        check((await frame()).every((v, i) => v === first[i]), 'ruby grid recovery')
      } else {
        view.copies = 3
        const triple = await frame()
        for (const x of [47, 147]) {
          const pos = (84 * width + x) * 4
          check(triple[pos] > triple[pos + 1] + 55 && triple[pos+1] !== first[pos+1], 'missing side crystal')
        }
        check(crystal.generations === 1, 'instancing rebuilt mesh')
        view.copies = 1
        view.yaw += .4
        const rotated = await frame()
        check(rotated.some((v, i) => v !== first[i]) && crystal.generations === 1, 'rotation failed')
        Object.assign(view, initial_view())
        for (const sides of [6, 12, 18]) {
          view.sides = sides
          const changed = await frame()
          check(changed.every((v, i) => v === first[i]) === (sides === 18), 'crystal cut mismatch')
        }
        for (let i = 0; i < 48; i++) {
          crystal.draw(target, { ...view, pitch: i % 2 ? .12 : .8, zoom: i % 2 ? 1.45 : .55, sides: i % 2 ? 6 : 18 })
          if (i % 8 === 7) await device.queue.onSubmittedWorkDone()
        }
        check((await frame()).every((v, i) => v === first[i]), 'crystal recovery')
        for (const sides of [18, 6, 12, 18]) {
          view.sides = sides
          const base = await compare()
          view.yaw += .35
          check((await compare()).some((v,i) => v !== base[i]), 'comparison did not rotate')
          view.yaw = initial_view().yaw
        }
        check(crystal.extractions === 4, 'unexpected field rebuild')
        for (let i = 0; i < 24; i++) {
          crystal.draw(target, { ...view, compare: i % 2 === 0, sides: i % 3 ? 12 : 6, pitch: i % 2 ? .12 : .8 })
          if (i % 6 === 5) await device.queue.onSubmittedWorkDone()
        }
        view.compare = false
        check((await frame()).every((v,i) => v === first[i]), 'comparison reset failed')
      }
    } finally {
      crystal.dispose()
      crystal.dispose()
      buffer.destroy()
      target.destroy()
    }
    rejects(() => crystal.draw(target, view), 'Crystal disposed')
  }
  return performance.now() - start
}

// White-box measurement on a disposable, already drawn comparison scene.
// Reuse its actual pipelines and bindings; never enable timestamps in the viewer.
async function crystal_timings(device, cases, batch = 1) {
  check(cases.length >= 1 && cases.length <= 7 && [1,8].includes(batch), 'invalid measurement budget')
  const target = device.createTexture({ size: [1152, 720], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT })
  const scenes = cases.map(() => new Crystal(device, 'rgba8unorm', 1152, 720))
  const rounds = 9, paths = 5, count = rounds * paths * 2 * cases.length
  const queries = device.createQuerySet({ type: 'timestamp', count })
  const result = device.createBuffer({ size: count * 8, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC })
  const read = device.createBuffer({ size: count * 8, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
  try {
    const view = { ...initial_view(), compare: true }
    cases.forEach(([population,pixels],i) => scenes[i].draw(target,{...view,population,pixels}))
    await device.queue.onSubmittedWorkDone()
    const encoder = device.createCommandEncoder()
    const color = target.createView()
    const visits = new Set()
    for (let turn = 0; turn < rounds * cases.length; turn++) {
      const round = Math.floor(turn / cases.length)
      const workload = (round + turn) % cases.length
      const scene = scenes[workload], depth = scene.depth.createView()
      const population = cases[workload][0], instances = population || 1
      const slot = workload * rounds + round
      visits.add(slot)
      // Rotate order to avoid always charging the same path for the first pass.
      for (let j = 0; j < paths; j++) {
        const path = (round + workload + j) % paths
        const index = (slot * paths + path) * 2
        const timestampWrites = { querySet: queries, beginningOfPassWriteIndex: index, endOfPassWriteIndex: index + 1 }
        if (path < 2) {
          const pass = encoder.beginComputePass({ timestampWrites })
          pass.setPipeline(path ? scene.extractor : scene.cutter)
          pass.setBindGroup(0, path ? scene.extraction : scene.cutting)
          for (let repeat = 0; repeat < batch; repeat++) pass.dispatchWorkgroups(Math.ceil(view.sides * 5 / 64))
          pass.end()
          continue
        }
        const pass = encoder.beginRenderPass({ timestampWrites,
          colorAttachments: [{ view: color, loadOp: 'clear', storeOp: 'store' }],
          depthStencilAttachment: { view: depth, depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'discard' },
        })
        pass.setScissorRect((path - 2) * 384, 0, 384, 720)
        if (path === 4) {
          pass.setPipeline(scene.tracer)
          pass.setBindGroup(0, scene.tracing)
          pass.draw(population ? 6 : 3, instances)
        } else {
          pass.setPipeline(scene.stone)
          pass.setBindGroup(0, scene.facets)
          pass.setVertexBuffer(0, path === 2 ? scene.mesh : scene.extracted)
          pass.draw(view.sides * 27, instances, 0, (path - 2) * instances)
        }
        pass.end()
      }
    }
    check(visits.size === rounds * cases.length, 'incomplete measurement rotation')
    encoder.resolveQuerySet(queries, 0, count, result, 0)
    encoder.copyBufferToBuffer(result, 0, read, 0, count * 8)
    device.queue.submit([encoder.finish()])
    await read.mapAsync(GPUMapMode.READ)
    const stamps = new BigUint64Array(read.getMappedRange())
    return cases.map((_,i) => Array.from({ length: paths }, (_, path) => Array.from({ length: rounds - 1 }, (_, sample) => {
      const at = ((i * rounds + sample + 1) * paths + path) * 2
      return Number(stamps[at + 1] - stamps[at]) / 1000 / (path < 2 ? batch : 1)
    })))
  } finally {
    read.destroy()
    result.destroy()
    queries.destroy()
    for (const scene of scenes) scene.dispose()
    target.destroy()
  }
}

async function gallery_checks(device) {
  const start = performance.now()
  const target = device.createTexture({ size: [1152,720], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
  const buffer = device.createBuffer({ size: 1152*720*4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
  const scene = new Gallery(device, 'rgba8unorm')
  const view = family_view()
  function reject(reason, bad) {
    try { scene.draw(target, bad) } catch (e) { check(e.message === reason, 'wrong gallery diagnostic'); return }
    throw new Error('missing gallery diagnostic')
  }
  const read = async () => {
    const encoder = device.createCommandEncoder()
    encoder.copyTextureToBuffer({ texture: target }, { buffer, bytesPerRow: 4608 }, [1152,720])
    device.queue.submit([encoder.finish()])
    await buffer.mapAsync(GPUMapMode.READ)
    const pixels = new Uint8ClampedArray(buffer.getMappedRange()).slice()
    buffer.unmap()
    return pixels
  }
  const preview = (name, pixels) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1152
    canvas.height = 720
    canvas.getContext('2d').putImageData(new ImageData(pixels,1152,720),0,0)
    window[name] = canvas
  }
  try {
    for (const invalid of [{profiles:0},{profiles:17},{sides:7},{angle:NaN},{separate:1}])
      reject('Invalid family', { ...view, ...invalid })
    for (const profiles of [4,1,16]) {
      const grouped = { ...view, profiles }
      const result = scene.draw(target, grouped)
      check(result.bytes === profiles * 15552 && result.meshes === profiles, 'wrong family storage')
      const original = await read()
      for (let id = 0; id < 16; id++) {
        const pos = ((90+180*Math.floor(id/4))*1152 + 144+288*(id%4))*4
        check(original[pos] > original[pos+1]+50, 'missing specimen')
      }
      if (profiles === 4) preview('family_preview',original)
      const update = scene.draw(target, { ...grouped, edited:true })
      check(update.rebuilt === 1 && update.uploaded === 64, 'unrelated family rebuilt')
      const changed = await read()
      const affected = new Set()
      for (let i=0; i<changed.length; i+=4) {
        if (changed[i] !== original[i] || changed[i+1] !== original[i+1] || changed[i+2] !== original[i+2])
          affected.add(Math.floor(i/(4*1152*180))*4 + Math.floor((i/4%1152)/288))
      }
      check(affected.size === 16/profiles && [...affected].every(id => id < 16/profiles), 'edit escaped family')
      const copies = { ...grouped, separate:true }
      const distinct = scene.draw(target, copies)
      check(distinct.bytes === 248832 && (await read()).every((v,i) => v === original[i]), 'sharing changed pixels')
      check(scene.draw(target, { ...copies, edited:true }).rebuilt === 16/profiles, 'wrong individual rebuild count')
    }
    for (let i=0; i<32; i++) {
      scene.draw(target,{ ...view, profiles:i%2 ? 1 : 16, angle:i, sides:i%2 ? 6 : 18 })
      if (i%4 === 3) await device.queue.onSubmittedWorkDone()
    }
    scene.draw(target,view)
    check(scene.draw(target,{...view,angle:2}).rebuilt === 0, 'rotation rebuilt cut')
    await device.queue.onSubmittedWorkDone()
  } finally {
    scene.dispose()
    scene.dispose()
    target.destroy()
    buffer.destroy()
  }
  reject('Gallery disposed', view)
  return performance.now()-start
}

async function cavern_checks(device) {
  const start = performance.now()
  const format = navigator.gpu.getPreferredCanvasFormat()
  const scene = new Cavern(device,format)
  const camera = entrance()
  const target = device.createTexture({ size: [1152,720], format, usage: GPUTextureUsage.RENDER_ATTACHMENT })
  function reject(view, message) {
    try { scene.draw(target, view) } catch (e) { check(e.message === message, 'wrong cave diagnostic'); return }
    throw new Error('missing cave diagnostic')
  }
  try {
    for (const bad of [{z:19},{x:3},{yaw:Infinity},{sides:0},{pitch:1.5},{height:0}]) reject({...camera,...bad},'Invalid cavern view')
    const outside = entrance()
    for (let i=0; i<200; i++) walk(outside,0,.28,0)
    check(outside.x === 2.55, 'old side boundary retained')
    const coarse = {...outside,sides:6}, free = {...outside,flying:true}
    for (let i=0; i<200; i++) {
      walk(outside,.15,0,0)
      walk(coarse,.15,0,0)
      walk(free,.15,0,0,.03,.04)
      check(clear_ground(outside.x,outside.z) && outside.z === coarse.z, 'geometry affected movement')
    }
    check(outside.z < 1 && free.z === 18.4 && free.pitch === 1.4 && free.height === 3.6, 'flight or bed boundary failed')
    check(!clear_ground(2.29,.92), 'stone center walkable')
    let error = ''
    try { walk(camera,1,0,0) } catch (e) { error = e.message }
    check(error === 'Invalid camera step', 'unbounded camera step')
    Object.assign(camera,entrance())
    const first = await snapshot(device,scene,camera)
    check(first.rebuilt === 4 && first.uploaded === 144+32*first.submitted, 'wrong cavern upload')
    const visible = first.coverage.slice(1).filter(n => n > 0).length
    check(visible > 12 && visible <= first.submitted && first.coverage[0] > 100000, 'missing crystal beds')
    const canvas = document.createElement('canvas')
    canvas.width = 1152
    canvas.height = 720
    const rgba = first.pixels.slice()
    for (let i=0; i<rgba.length; i+=4) {
      if (format === 'bgra8unorm') [rgba[i],rgba[i+2]] = [rgba[i+2],rgba[i]]
      rgba[i+3] = 255
    }
    canvas.getContext('2d').putImageData(new ImageData(rgba,1152,720),0,0)
    window.cavern_preview = canvas
    let skipped = 0
    for (const [x,z,yaw] of [[0,-2.2,0],[.86,4,.73],[-.86,16,Math.PI],[0,16,0],[0,-3,Math.PI]]) {
      const pose = { ...camera, x,z,yaw }
      const actual = await snapshot(device,scene,pose)
      const all = await snapshot(device,scene,pose,false)
      check(!actual.rebuilt && all.submitted === 60 && actual.pixels.every((v,i) => v === all.pixels[i]), 'culling changed pixels')
      skipped += 60 - actual.submitted
    }
    check(skipped > 60, 'no work skipped')
    for (const pitch of [-1.32,.72]) {
      const pose = {...camera, x:1.6, z:3.1, height:2.6, pitch, flying:true}
      const a = await snapshot(device,scene,pose), b = await snapshot(device,scene,pose,false)
      check(a.pixels.every((v,i) => v === b.pixels[i]), 'tilt lost stones')
    }
    const sharp = await snapshot(device,scene,{...camera,sides:6})
    const strategies = ['pack','index','gpu','regenerate','formula']
    window.formula = [0,0]
    const trials = strategies.map(strategy => new Cavern(device,format,strategy))
    const timings = strategies.map(() => [])
    try {
      for (const [x,z,yaw,sides] of [[0,-2.2,0,18],[.86,4,.73,12],[-.86,16,Math.PI,6],[0,16,0,18],[0,-3,Math.PI,18]]) {
        const pose = {...camera,x,z,yaw,sides}
        const all = await snapshot(device,scene,pose,false)
        for (const [i,trial] of trials.entries()) {
          const frame = await snapshot(device,trial,pose)
          if (i === 4) {
            // Experimental candidate, not an equivalent rendering path. Count failures.
            const a = new Uint32Array(frame.pixels.buffer), b = new Uint32Array(all.pixels.buffer)
            for (let j=0; j<a.length; j++) {
              if (a[j] !== b[j]) window.formula[0]++
              if (frame.pixels[j*4+3] !== all.pixels[j*4+3]) window.formula[1]++
            }
          } else check(frame.pixels.every((v,j) => v === all.pixels[j]), 'transfer changed image or ID')
          const gpu = i === 2 || i === 4
          const bytes = 80+frame.rebuilt*16+(gpu ? 0 : frame.submitted*(i===1 ? 4 : 32))
          check(frame.uploaded === bytes && (frame.submitted === null) === gpu, 'transfer accounting')
        }
      }
      // Rotate strategies at the entrance; wait for completion, not just encoding.
      for (let round=0; round<9; round++) for (let j=0; j<trials.length; j++) {
        const index = (round+j)%trials.length
        const before = performance.now()
        const result = trials[index].draw(target,camera)
        const sent = performance.now()
        await device.queue.onSubmittedWorkDone()
        const complete = performance.now()
        check(result.uploaded === [2000,320,80,2000,80][index], 'entrance upload mismatch')
        if (round) timings[index].push([sent-before,complete-before])
      }
      window.transfer_ms = timings
    } finally { trials.forEach(trial => trial.dispose()) }
    check(sharp.rebuilt === 4 && sharp.pixels.some((v,i) => v !== first.pixels[i]), 'unchanged cave detail')
    for (let i=0; i<24; i++) {
      scene.draw(target,{ ...camera, z:i*.65, sides:i%2 ? 12 : 18, yaw:i*.19 })
      if (i%4 === 3) await device.queue.onSubmittedWorkDone()
    }
    const restored = await snapshot(device,scene,camera)
    check(restored.pixels.every((v,i) => v === first.pixels[i]), 'cave reset mismatch')
    return [performance.now()-start,visible,first.submitted,skipped]
  } finally {
    scene.dispose()
    scene.dispose()
    target.destroy()
    reject(camera,'Cavern disposed')
  }
}

async function graphics(measure) {
  const adapter = await navigator.gpu?.requestAdapter()
  check(adapter, 'WebGPU adapter unavailable')
  const timed = measure && adapter.features.has('timestamp-query')
  const device = await adapter.requestDevice({ requiredFeatures: timed ? ['timestamp-query'] : [] })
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
    const crystal_ms = await crystal_checks(device)
    const gallery_ms = await gallery_checks(device)
    const cave = await cavern_checks(device)
    const gpu_us = timed ? [] : null
    if (timed) {
      const cases = measure === 'area' ? [[1,400],[4,200],[16,100],[64,50],[256,25],[1,400]] : measure === 'handful' ? [[1,12],[10,12],[100,12],[1000,12],[10,48],[10,96],[10,12]] : [[0,40]]
      gpu_us.push(...await crystal_timings(device, cases, measure === 'area' ? 8 : 1))
    }
    check(!await device.popErrorScope(), 'WebGPU validation error')
    return { samples, focus_ms, crystal_ms, gallery_ms, cave, transfers: window.transfer_ms, formula: window.formula, gpu_us, coverage: window.coverage }
  } finally {
    device.destroy()
  }
}

window.run_checks = async measure => ({ rows: await histories(), ...await graphics(measure) })
