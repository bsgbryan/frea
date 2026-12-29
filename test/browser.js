import { Recorder } from '../scratch/recorder.ts'
import { crossing_trials, population_trials } from '../scratch/crossing.js'
import { Crystal, initial_view, deformation, grid } from '../scratch/crystal.ts'
import { Cavern, George, Pacer, clear_ground, entrance, snapshot, walk } from '../scratch/cavern.ts'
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

function promise_holds(base, fine, format) {
  const red = format === 'bgra8unorm' ? 2 : 0, blue = 2-red
  let changes = 0, highlights = 0
  for (let i=0; i<base.length; i+=4) {
    if (base[i+3] !== fine[i+3]) return false
    const bright = Math.max(base[i+1],base[i+blue]) >= 142
    const protected_pixel = !base[i+3] || bright
    if (base[i+3] && bright) highlights++
    for (let k=0; k<3; k++) {
      const diff = base[i+k]-fine[i+k]
      if (diff < 0 || diff > (protected_pixel ? 0 : 6)) return false
      if (diff) changes++
    }
    if (base[i+red] > base[i+1]+90 && fine[i+red] <= fine[i+1]+83) return false
  }
  return { changes, highlights }
}

async function walk_trials(device,scene,target,format) {
  const visible = new George()
  for (let i=0; i<10000; i++) {
    visible.observe(i%20 < 10 ? 30 : 8)
    if (visible.needs_control) visible.control(1,true)
    check(visible.fine && visible.outcome !== 'testing', 'visible probe flicker')
  }
  const probe = new George()
  for (const invalid of [0,-1,Infinity,NaN,undefined,20]) {
    for (const ms of [21,21,invalid,21,16]) probe.observe(ms)
    check(probe.fine, 'invalid or isolated pressure triggered switch')
  }
  for (let i=0; i<10000; i++) probe.observe(i%2 ? 21 : 11)
  check(probe.fine, 'noise switched detail')
  for (const ms of [16,21,21,21]) probe.observe(ms)
  check(probe.fine && probe.needs_control, 'premature reduction')
  probe.control(1)
  check(!probe.fine, 'pressure ignored')
  for (const ms of [16,16,90,16,16]) probe.observe(ms)
  check(!probe.fine && probe.outcome === 'faster sample', 'improvement rejected')
  for (let i=0; i<9; i++) probe.observe(11)
  check(!probe.fine, 'early recovery')
  for (const ms of [12,11,11,11,11,11]) probe.observe(ms)
  check(!probe.fine, 'threshold counted')
  probe.observe(11)
  check(probe.fine, 'no recovery')

  for (const idle of [0,NaN,-1,Infinity,15,20,100]) {
    const veto = new George()
    veto.control(1)
    for (const ms of [30,30,30,30]) veto.observe(ms)
    check(veto.needs_control, 'missing queue check')
    veto.control(idle)
    for (let i=0; i<10000; i++) veto.observe(30)
    check(veto.fine && !veto.needs_control && veto.outcome === (idle >= 15 && Number.isFinite(idle) ? 'slow empty queue' : 'uncertain queue'), 'queue veto ignored')
  }
  for (const bad of [0,Infinity,NaN,100]) {
    const trial = new George()
    for (const ms of [100,100,100]) trial.observe(ms)
    trial.control(1)
    for (const ms of [10,100,100,100,bad]) trial.observe(ms)
    check(trial.fine && trial.outcome === (bad === 100 ? 'no clear gain' : 'inconclusive'), 'failed trial retained')
    for (let i=0; i<10000; i++) trial.observe(100)
    check(trial.fine && trial.outcome, 'repeated failed intervention')
    for (let i=0; i<10; i++) trial.observe(10)
    for (const ms of [100,100,100]) trial.observe(ms)
    trial.control(1)
    for (const ms of [80,80,80,90,100]) trial.observe(ms)
    check(!trial.fine && trial.outcome === 'faster sample', 'trial did not rearm')
  }
  const policy = new George(), reference = entrance()
  const views = [entrance(),entrance(),entrance()], times = [[],[],[]], choices = []
  for (let round=0; round<=12; round++) {
    if (round) walk(reference,.3,.02,.01)
    for (let j=0; j<3; j++) {
      const i = (round+j)%3, pose = views[i]
      pose.grain = i === 2 ? policy.fine : i === 1
      if (round) walk(pose,.3,.02,.01)
      const start = performance.now()
      const draw = scene.draw(target,pose)
      await device.queue.onSubmittedWorkDone()
      const ms = performance.now()-start
      check(Object.keys(reference).every(k => k === 'grain' || pose[k] === reference[k]), 'walk diverged')
      if (!round) continue
      check(!draw.rebuilt, 'grain rebuilt geometry')
      times[i].push(ms)
      if (i === 2) {
        choices.push(Number(pose.grain))
        policy.observe(ms)
        if (policy.needs_control) {
          const idle = performance.now()
          await device.queue.onSubmittedWorkDone()
          const empty = performance.now()-idle
          policy.control(empty)
          window.walk_control = [empty,Number(policy.fine)]
        }
      }
    }
    if (round && round%4 === 0) {
      const frames = []
      for (const pose of views) frames.push((await snapshot(device,scene,pose)).pixels)
      check(promise_holds(frames[0],frames[1],format), 'walk broke visual promise')
      const expected = frames[Number(views[2].grain)]
      check(frames[2].every((v,i) => v === expected[i]), 'wrong adaptive image')
    }
  }
  return [...times,choices]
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
    for (const bad of [{grain:1},{z:19},{x:3},{yaw:Infinity},{sides:0},{pitch:1.5},{height:0}]) reject({...camera,...bad},'Invalid cavern view')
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
    const fine = await snapshot(device,scene,{...camera,grain:true})
    const evidence = promise_holds(first.pixels,fine.pixels,format)
    check(evidence && evidence.changes > 500 && evidence.highlights > 10 && !fine.rebuilt, 'missing detail or glint')
    window.walk_results = await walk_trials(device,scene,target,format)
    const corrupted = fine.pixels.slice()
    corrupted[3] ^= 1
    check(!promise_holds(first.pixels,corrupted,format), 'lost ID accepted')
    corrupted[3] ^= 1
    corrupted[0] ^= 128
    check(!promise_holds(first.pixels,corrupted,format), 'color corruption accepted')
    const sharp = await snapshot(device,scene,{...camera,sides:6})
    check(!promise_holds(first.pixels,sharp.pixels,format), 'geometry change accepted')
    const strategies = ['pack','index','gpu','regenerate','formula']
    window.formula = [0,0]
    const trials = strategies.map(strategy => new Cavern(device,format,strategy))
    const timings = strategies.map(() => [])
    try {
      for (const [x,z,yaw,sides] of [[0,-2.2,0,18],[.86,4,.73,12],[-.86,16,Math.PI,6],[0,16,0,18],[0,-3,Math.PI,18]]) {
        const pose = {...camera,x,z,yaw,sides}
        const all = await snapshot(device,scene,pose,false)
        const detailed = await snapshot(device,scene,{...pose,grain:true})
        check(promise_holds(all.pixels,detailed.pixels,format), 'crystal promise broken')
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

// Separate from the viewer: query readback happens only after all timed draws.
async function clock_trials(device,scene,target,stage) {
  const queries = device.features.has('timestamp-query') ? device.createQuerySet({type:'timestamp',count:18}) : null
  const result = queries && device.createBuffer({size:144,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})
  const read = queries && device.createBuffer({size:144,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
  const frame = () => {
    stage(document.hidden ? 'hidden animation callback' : 'animation callback')
    return new Promise(resolve => requestAnimationFrame(resolve))
  }
  const rows = []
  try {
    for (let i=0; i<9; i++) {
      stage('drained notification')
      const idle = performance.now()
      await device.queue.onSubmittedWorkDone()
      const empty = performance.now()-idle
      const a = await frame(), b = await frame()
      const pose = entrance()
      const writes = queries ? {querySet:queries,beginningOfPassWriteIndex:i*2,endOfPassWriteIndex:i*2+1} : undefined
      stage('render notification')
      const start = performance.now()
      scene.draw(target,pose,false,true,writes)
      const submitted = performance.now()
      await device.queue.onSubmittedWorkDone()
      const notified = performance.now()
      const next = await frame()
      if (i) rows.push([submitted-start,notified-submitted,empty,b-a,next-b])
    }
    if (queries) {
      stage('timestamp readback')
      const encoder = device.createCommandEncoder()
      encoder.resolveQuerySet(queries,0,18,result,0)
      encoder.copyBufferToBuffer(result,0,read,0,144)
      device.queue.submit([encoder.finish()])
      await read.mapAsync(GPUMapMode.READ)
      const stamps = new BigUint64Array(read.getMappedRange())
      rows.forEach((row,i) => row.push(Number(stamps[2*i+3]-stamps[2*i+2])/1e6))
    }
    return rows
  } finally {
    read?.destroy()
    result?.destroy()
    queries?.destroy()
  }
}

// Proposed comparison only. Even one missing stone or unretained glint matters.
function near_feature(pixels,i,id,blue,brightness=0) {
  const x = (i/4)%1152, y = Math.floor(i/4608)
  for (let dy=-2; dy<=2; dy++) for (let dx=-2; dx<=2; dx++) {
    if (dx*dx+dy*dy>4 || x+dx<0 || x+dx>=1152 || y+dy<0 || y+dy>=720) continue
    const j = i+4*dx+4608*dy
    if (pixels[j+3] !== id) continue
    const light = Math.max(pixels[j+1],pixels[j+blue])
    if (!brightness || (light >= 142 && Math.abs(light-brightness)<=12)) return true
  }
  return false
}

function feature_limits(base,variant,format) {
  const blue = format === 'bgra8unorm' ? 0 : 2
  let changed = 0, bright = 0, lost = 0, missing = 0, gained = 0, covered = 0
  let distant = 0, unmatched = 0, recolored = 0, shifted = 0
  for (let id=1; id<=60; id++) {
    if (base.coverage[id] && !variant.coverage[id]) missing++
    if (!base.coverage[id] && variant.coverage[id]) gained++
  }
  for (let i=0; i<base.pixels.length; i+=4) {
    const id = base.pixels[i+3], same = id === variant.pixels[i+3]
    if (!same) {
      changed++
      const other = variant.pixels[i+3]
      if ((id && !near_feature(variant.pixels,i,id,blue)) || (other && !near_feature(base.pixels,i,other,blue))) distant++
    }
    if (!id) continue
    covered++
    if (same && [0,1,2].some(k => Math.abs(base.pixels[i+k]-variant.pixels[i+k])>6)) recolored++
    const light = Math.max(base.pixels[i+1],base.pixels[i+blue])
    if (light < 142) continue
    bright++
    const absent = !same || Math.max(variant.pixels[i+1],variant.pixels[i+blue]) < 142
    if (absent) lost++
    if (!near_feature(variant.pixels,i,id,blue,light)) unmatched++
    else if (absent) shifted++
  }
  return [covered,changed,bright,lost,missing,gained,Number(!missing && !gained && !lost && changed*100 <= covered),distant,unmatched,recolored,shifted]
}

// Real canvas, synthetic input. Keep one ordered input per animation callback;
// report time waiting for a submission slot separately from callback cadence.
async function submission_trials(device,scene,format) {
  const canvas = document.createElement('canvas')
  canvas.width = 1152
  canvas.height = 720
  canvas.style.cssText = 'position:fixed;inset:0;width:min(100vw,160vh);height:auto'
  document.body.append(canvas)
  const context = canvas.getContext('webgpu')
  const read = device.createBuffer({size:1152*720*4,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
  const step = (pose,i) => walk(pose,.12,i%2 ? .03 : -.03,i*.002)
  const reference = entrance()
  for (let i=0; i<12; i++) step(reference,i)
  const rows = []
  try {
    context.configure({device,format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC})
    const expected = await snapshot(device,scene,reference)
    for (const limit of [1,2,3,4,8,8,4,3,2,1]) {
      const pose = entrance(), inputs = [], pending = new Set(), sent = [], waits = [], cadence = []
      let received = 0, peak = 0, completed = 0, previous = 0, failed = false, blocked = 0
      while (sent.length < 12) {
        await new Promise(resolve => requestAnimationFrame(resolve))
        const now = performance.now()
        check(!failed && cadence.length < 600, 'submission stalled')
        if (previous) cadence.push(now-previous)
        previous = now
        if (received < 12) inputs.push([received++,now])
        if (pending.size >= limit) { blocked++; continue }
        const [i,at] = inputs.shift()
        check(i === sent.length, 'input reordered')
        step(pose,i)
        const target = context.getCurrentTexture()
        scene.draw(target,pose,true)
        if (i === 11) {
          const encoder = device.createCommandEncoder()
          encoder.copyTextureToBuffer({texture:target},{buffer:read,bytesPerRow:4608},[1152,720])
          device.queue.submit([encoder.finish()])
        }
        sent.push(performance.now())
        waits.push(sent[i]-at)
        pending.add(i)
        peak = Math.max(peak,pending.size)
        void device.queue.onSubmittedWorkDone().then(() => {
          if (!pending.delete(i) || completed++ !== i) failed = true
        }, () => { failed = true })
      }
      await device.queue.onSubmittedWorkDone()
      check(!failed && !inputs.length && !pending.size && completed === 12 && peak <= limit, 'submission accounting')
      check(Object.keys(reference).every(key => reference[key] === pose[key]), 'pipeline movement changed')
      await read.mapAsync(GPUMapMode.READ)
      const pixels = new Uint8Array(read.getMappedRange())
      check(pixels.every((value,i) => value === expected.pixels[i]), 'pipeline changed image')
      read.unmap()
      rows.push([limit,peak,(sent[11]-sent[0])/11,Math.max(...waits),cadence.reduce((a,b)=>a+b,0)/cadence.length,blocked])
    }
    return rows
  } finally {
    read.destroy()
    context.unconfigure()
    canvas.remove()
  }
}

// Confirmation requires a run of good intervals, not just the first draw.
class Recovery {
  first = null
  cadence = null
  restored = null
  relapses = 0
  changes = 0
  steady = 0
  fresh = 0
  previous = null

  constructor(start,limit) {
    this.start = start
    this.limit = limit
  }

  observe(now,sent,wait,limit) {
    if (limit!==this.limit) this.changes++
    this.limit = limit
    const elapsed = now-this.start
    const gap = this.previous===null ? elapsed : now-this.previous
    if (gap>25 || wait>25) {
      if (this.restored!==null) this.relapses++
      this.restored = null
      this.fresh = 0
    }
    if (gap>25) this.steady = 0
    if (!sent) return
    this.first ??= elapsed
    if (this.previous!==null && gap<=25) {
      if (++this.steady===12) this.cadence ??= elapsed
      if (wait<=25 && ++this.fresh===12) this.restored = elapsed
    }
    this.previous = now
  }

  row() { return [this.first,this.cadence,this.restored,this.relapses,this.changes].map(n=>n ?? -1) }
}

async function pressure_trials(device,scene,target) {
  const rows = []
  for (const strategy of ['auto','two','two','auto']) {
    const pacer = new Pacer(16,strategy), pose = entrance()
    let pending = 0, waiting, failed = false
    for (const [phase,turns] of [['ordinary',32],['spike',24],['heavy',72],['recovery',96]]) {
      let peak = 0, blocked = 0, worst = 0, draws = 0, groups = 0
      const recovery = phase==='recovery' ? new Recovery(performance.now(),pacer.limit) : null
      for (let i=0;i<turns;i++) {
        const now = await new Promise(requestAnimationFrame)
        check(!document.hidden && !failed,'pressure interrupted')
        waiting ??= now
        worst = Math.max(worst,now-waiting)
        pacer.opportunity(pending>=pacer.limit,now-waiting,pending)
        walk(pose,i%2 ? -.04 : .04,0,0)
        if (pending>=pacer.limit) {
          blocked++
          recovery?.observe(performance.now(),false,now-waiting,pacer.limit)
          continue
        }
        const age = now-waiting
        waiting = undefined
        const start = performance.now(), revision = pacer.revision
        const count = phase==='heavy' ? 8 : phase==='spike' && !groups ? 16 : 1
        for (let j=0;j<count;j++) scene.draw(target,pose)
        recovery?.observe(performance.now(),true,age,pacer.limit)
        draws+=count
        groups++
        peak = Math.max(peak,++pending)
        void device.queue.onSubmittedWorkDone().then(()=>{
          pending--
          pacer.complete(performance.now()-start,revision)
        },()=>{ failed = true })
      }
      check(groups+blocked===turns && peak<=3 && Math.abs(pose.z+2.2)<1e-6,'pressure accounting')
      if (phase==='recovery') check(groups>0,'no recovery draws')
      rows.push([groups,draws,blocked,peak,worst,pacer.limit,...(recovery?.row() ?? [])])
    }
    await device.queue.onSubmittedWorkDone()
    check(!pending && !failed,'pressure drain failed')
  }
  return rows
}

async function burst_trials(device,scene,target) {
  const rows = []
  for (const limit of [1,2,3,4,8,16,16,8,4,3,2,1]) {
    const pose = entrance(), start = performance.now()
    for (let i=0; i<limit; i++) {
      walk(pose,i%2 ? -.1 : .1,0,0)
      scene.draw(target,pose)
    }
    const sent = performance.now()
    await device.queue.onSubmittedWorkDone()
    const end = performance.now()
    rows.push([limit,sent-start,end-sent,(end-start)/limit])
  }
  return rows
}

async function jeweler_trials(device,scene,target,format) {
  // emit() writes a,c,b,b,c,d on each lower face and a,c,b on each tip.
  // Only equal corners on the same face may reuse that face's normal.
  const indices = Uint16Array.from({length:486},(_,i) => i<432 && i%6===4 ? i-3 : i)
  const both = indices.map((v,i) => i<432 && i%6===3 ? i-1 : v)
  check(new Set(indices).size === 414 && new Set(both).size === 342,'wrong facet reuse')
  const differences = [0,0,0]
  const corners = device.createBuffer({size:indices.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST})
  const rows = []
  try {
    device.queue.writeBuffer(corners,0,indices)
    let error = ''
    try { scene.draw(target,{...entrance(),sides:6},false,true,undefined,corners) } catch (e) { error = e.message }
    check(error === 'Invalid facet indices','cut mismatch accepted')
    const pose = entrance()
    for (const turn of [0,.24,.24,-.24,-.24]) {
      walk(pose,turn,0,turn)
      const base = await snapshot(device,scene,pose)
      const reuse = await snapshot(device,scene,pose,true,corners)
      check(base.pixels.every((v,i) => v === reuse.pixels[i]), 'principal facet changed')
      check(feature_limits(base,reuse,format)[6] === 1,'facet promise broken')
      device.queue.writeBuffer(corners,0,both)
      const candidate = await snapshot(device,scene,pose,true,corners)
      for (let i=0; i<base.pixels.length; i++) {
        const delta = Math.abs(base.pixels[i]-candidate.pixels[i])
        if (delta) differences[i%4 === 3 ? 1 : 0]++
        differences[2] = Math.max(differences[2],delta)
      }
      device.queue.writeBuffer(corners,0,indices)
    }
    for (let round=0; round<9; round++) {
      const row = []
      for (let j=0; j<2; j++) {
        const index = (round+j)%2, start = performance.now()
        scene.draw(target,pose,false,true,undefined,index ? corners : undefined)
        await device.queue.onSubmittedWorkDone()
        row[index] = performance.now()-start
      }
      if (round) rows.push(row)
    }
    return {jewels:rows,differences}
  } finally { corners.destroy() }
}

function recorder_checks() {
  const record = new Recorder(), timing = new Float64Array(2)
  let now = 0
  for (let i=0; i<8000; i++) {
    now += i === 100 ? 51 : i === 200 ? 300 : 25
    const id = record.begin(now,1,0)
    timing[0] = now+1
    timing[1] = now+2
    record.draw(id,i+1,0,60,now,timing,true)
    if (i===6000 || i===7000) record.mark(now+3,true,false)
    record.complete(id,4)
    if (i >= 13) record.complete(i-13,999)
  }
  const {callbacks,submissions,trigger,trace} = record.report()
  check(callbacks.count===7999 && callbacks.p99===25 && callbacks.over25===2 && callbacks.over50===2 && callbacks.over250===1 && callbacks.recovered===2,'interval histogram')
  check(trigger===100 && trace.length===13 && trace.every((r,i)=>r[0]===94+i && r[8]===4) && submissions.max===300,'hitch window overwritten')
  check(record.budget(26).callbacks.frequency && !record.budget(26).callbacks.severity &&
    record.budget(26).callbacks.recovery && !record.budget(26).wait && record.budget().wait===null,'experience limits')
  const {manual,marked,marker} = record.report()
  check(marker.after_callback_ms===3 && marker.moving && !marker.trusted && marker.segment===1,'marker misaligned')
  const paused = new Recorder()
  paused.begin(10,0,0)
  paused.pause()
  paused.mark(200,false,true)
  check(paused.report().marker.after_callback_ms===null && !paused.report().marker.moving,'invented mark timing')
  check(marked===6000 && manual.length===13 && manual.every((r,i)=>r[0]===5994+i && r[8]===4),'perceived hitch lost')
  const short = new Recorder()
  short.mark()
  check(short.budget(0).wait===null && short.report().callbacks.p95===null && short.report().marked===-1,'empty evidence')
  short.begin(0,0,0)
  short.mark()
  short.begin(25,0,0)
  check(!short.report().trace.length,'threshold triggered')
  short.begin(51,0,0)
  check(short.report().trace.length===3,'partial trace fabricated')
  let reason = ''
  try { short.begin(0,0,0) } catch (error) { reason = error.message }
  check(reason==='Invalid clock interval','reversed time accepted')
  short.begin(80,0,0)
  check(short.budget(0,2).callbacks.recovery===false && short.report().callbacks.episodes===1,'consecutive delays')
  short.pause()
  short.begin(5000,0,0)
  check(short.report().callbacks.max===29 && short.report().manual.length===5 && short.report().callbacks.recovered===0,'idle counted')
}

function pacing_checks() {
  const recovery = new Recovery(0,2)
  for (let i=0;i<=12;i++) recovery.observe(i*10,true,0,2)
  check(recovery.row().join()==='0,120,120,0,0','missing recovery confirmation')
  recovery.observe(151,false,31,1)
  check(recovery.row().join()==='0,120,-1,1,1','false sustained recovery')
  for (let i=0;i<=12;i++) recovery.observe(160+i*10,true,0,1)
  check(recovery.row().join()==='0,120,280,1,1','relapse not restored')
  for (const strategy of ['pair','reserve']) {
    const fixed = new Pacer(16,strategy)
    for (let i=0;i<10000;i++) {
      fixed.opportunity(true,10,2)
      fixed.complete(100,fixed.revision)
    }
    check(fixed.allowance(true)===2 && fixed.allowance(false)===(strategy==='pair'?2:1) && fixed.revision===0,'reservation drift')
  }
  const early = new Pacer(16,'early')
  early.opportunity(true,0)
  early.interrupt()
  early.opportunity(true,0)
  early.opportunity(true,9)
  check(early.limit===1,'discontinuous pressure')
  early.opportunity(true,18)
  check(early.limit===2 && early.trial.at===4,'missed early pressure')
  const probe = new Pacer(16,'probe')
  probe.entrance(NaN)
  probe.entrance(25)
  probe.entrance(50)
  check(probe.limit===1 && probe.probe_ms===25,'invalid or duplicate probe')
  const late = new Pacer(16,'probe')
  late.opportunity(false,0)
  late.entrance(100)
  check(late.limit===1,'late startup probe changed motion')
  for (const strategy of ['two','probe']) for (const [uses,ms,keep] of [[2,10,false],[3,10,true],[16,0,false],[16,41,false]]) {
    const trial = new Pacer(16,strategy)
    trial.entrance(26)
    check(trial.limit===2,'no provisional slot')
    for (let i=0;i<16;i++) {
      trial.complete(1,0)
      trial.complete(ms,trial.revision)
      trial.opportunity(false,0,Number(i<uses))
    }
    check(trial.limit===(keep ? 2 : 1) && trial.trial.retained===keep,'provisional evidence ignored')
  }
  const wrong = new Pacer(16,'two')
  for (let i=0;i<16;i++) {
    wrong.complete(10,wrong.revision)
    wrong.opportunity(i===8,i===8 ? 60 : 0,i===8 ? 2 : 1)
  }
  check(wrong.limit===1 && !wrong.trial.retained,'saturated trial retained')
  for (let i=0;i<48;i++) {
    wrong.complete(10,wrong.revision)
    wrong.opportunity(i<8,i<8 ? 12 : 0)
  }
  check(wrong.limit===2 && wrong.decision.retained,'failed to recover after overload')
  const startup = new Pacer(16)
  for (let i=0;i<32;i++) {
    startup.complete(10,startup.revision)
    startup.opportunity(i<8,0)
    check(startup.limit===(i<15 ? 1 : 2),'unequal startup windows')
  }
  check(startup.decision?.retained && startup.decision.window===16 && startup.decision.blocked_before===8,'startup evidence')
  const pacer = new Pacer()
  const window_of = (misses,ms,wait=12) => {
    for (let i=0; i<24; i++) {
      pacer.complete(ms,pacer.revision)
      pacer.opportunity(i<misses,i<misses ? wait : 0)
    }
  }
  window_of(2,10)
  window_of(24,NaN)
  check(pacer.limit === 1,'noise increased depth')
  window_of(8,10)
  check(pacer.limit === 2,'no pacing trial')
  pacer.complete(100000,0)
  window_of(3,11)
  window_of(8,12)
  check(pacer.limit === 2,'pacing cooldown')
  window_of(8,12)
  check(pacer.limit === 3,'missing third slot')
  window_of(4,12,30)
  check(pacer.limit === 2,'staler input retained')
  for (let i=0; i<3; i++) window_of(10,10)
  window_of(10,10)
  window_of(1,50)
  check(pacer.limit === 2,'slow drain retained')
  for (let i=0; i<6; i++) window_of(0,60)
  check(pacer.limit === 1,'no recovery')
  for (let i=0; i<1000; i++) {
    window_of(i%2 ? 4 : 12,10)
    check(pacer.limit>=1 && pacer.limit<=3,'unbounded pacing')
  }
}

// A compact camera fixture, not a second simulation. Every crossing has an
// ordered consequence, including the visits between two identical views.
async function replay_trials(device,scene,format) {
  const commands = [1,1,0,-1,-1,0,1,-1]
  const expected = [1,2,2,1,0,0,1,0]
  const history = ['0:enter','4:leave','6:enter','7:leave']
  const replay = async stride => {
    const pose = {...entrance(),grain:true}, events = [], images = new Map()
    let position = 0, draws = 0
    for (const [i,delta] of commands.entries()) {
      const prior = position
      position += delta
      // Undo rotation after moving back along the same segment.
      if (delta > 0) walk(pose,0,0,.125)
      walk(pose,delta*.25,0,0)
      if (delta < 0) walk(pose,0,0,-.125)
      if (!prior && position) events.push(i+':enter')
      if (prior && !position) events.push(i+':leave')
      check(position === expected[i] && pose.yaw === expected[i]*.125,'skipped command')
      if (!stride || (i+1)%stride) continue
      const frame = await snapshot(device,scene,pose)
      const key = expected[i]
      const previous = images.get(key)
      if (previous) check(frame.pixels.every((v,j) => v === previous[j]),'unstable repeated pose')
      else images.set(key,frame.pixels)
      draws++
    }
    check(events.join() === history.join(),'lost intermediate event')
    return {pose,draws,images}
  }
  const none = await replay(0), all = await replay(1), sparse = await replay(4)
  check([all,sparse].every(run => Object.keys(none.pose).every(k => none.pose[k] === run.pose[k])), 'replay pose mismatch')
  for (const [key,pixels] of sparse.images) {
    const expected_pixels = all.images.get(key)
    check(pixels.every((v,i) => v === expected_pixels[i]),'stale sparse view')
  }
  check(all.images.size === 3 && all.images.get(1).some((v,i) => v !== all.images.get(0)[i]),'missing pause or movement')
  return [none.draws,all.draws,sparse.draws,history.length]
}

window.cavern_research = async stage => {
  const adapter = await navigator.gpu.requestAdapter()
  const requiredFeatures = adapter.features.has('timestamp-query') ? ['timestamp-query'] : []
  const device = await adapter.requestDevice({requiredFeatures})
  device.pushErrorScope('validation')
  const format = navigator.gpu.getPreferredCanvasFormat()
  const target = device.createTexture({size:[1152,720],format,usage:GPUTextureUsage.RENDER_ATTACHMENT})
  const scene = new Cavern(device,format)
  try {
    stage('clocks')
    const clocks = await clock_trials(device,scene,target,stage)
    stage('features')
    const features = []
    const corner = new Uint8Array(4608*2)
    corner.set([0,154,0,7],8)
    check(near_feature(corner,0,7,2,142) && !near_feature(corner,0,8,2,142) && !near_feature(corner,0,7,2,167), 'feature tolerance boundary')
    corner.set([0,154,0,7],4604)
    check(!near_feature(corner,4608,7,2,154), 'feature wrapped row')
    for (const pose of [entrance(),{...entrance(),x:.86,z:4,yaw:.73}]) {
      const base = await snapshot(device,scene,pose)
      for (const sides of [18,12,6]) {
        const variant = await snapshot(device,scene,{...pose,sides,grain:sides===18})
        const scores = feature_limits(base,variant,format)
        check(scores[0] > 0 && (sides !== 18 || (scores[6] === 1 && scores.slice(7).every(n => n === 0))), 'feature reference rejected')
        features.push(scores)
      }
    }
    check(features[2][6] === 0 && features[2][3] > 0, 'missing glint control')
    stage('submission')
    const pipeline = await submission_trials(device,scene,format)
    stage('replay')
    recorder_checks()
    pacing_checks()
    const replay = await replay_trials(device,scene,format)
    stage('population')
    const wide = await population_trials(device,target,format)
    stage('jeweler')
    const jewels = await jeweler_trials(device,scene,target,format)
    stage('bursts')
    const bursts = await burst_trials(device,scene,target)
    stage('pressure')
    const pressure = await pressure_trials(device,scene,target)
    stage('crossing')
    const crossing = await crossing_trials(device,scene,target)
    stage('validation')
    check(!await device.popErrorScope(),'research validation error')
    return {clocks,features,pipeline,replay,...jewels,bursts,pressure,crossing,...wide}
  } finally {
    scene.dispose()
    target.destroy()
    device.destroy()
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
    return { samples, focus_ms, crystal_ms, gallery_ms, cave, walk: window.walk_results, control: window.walk_control ?? [], transfers: window.transfer_ms, formula: window.formula, gpu_us, coverage: window.coverage }
  } finally {
    device.destroy()
  }
}

window.run_checks = async measure => ({ rows: await histories(), ...await graphics(measure) })
