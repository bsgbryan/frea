// Frea · local comparison shared with the browser suite. Mira (ChatGPT).
import { Cavern, entrance, snapshot } from './cavern.ts'

function check(condition, message) {
  if (!condition) throw new Error(message)
}

export async function population_trials(device,target,format) {
  const origins = new Float32Array(8000)
  // Four lanes of 250; move the highest ID into the front row as a wrap control.
  for (let i=0; i<1000; i++) {
    const n = 999-i
    origins.set([(n%2 ? -1 : 1)*(1.1+.3*(n%10>>1)),0,.2+Math.floor(n/10)*.17,.11,i*.137,i+1],8*i)
  }
  for (const [strategy,data] of [['gpu',origins.subarray(8)],['formula',origins]]) {
    let error = ''
    try { new Cavern(device,format,strategy,data).dispose() } catch (e) { error = e.message }
    check(error === 'Invalid cavern population','missing population guard')
  }
  const strategies = ['pack','index','gpu'], scenes = [], rows = []
  try {
    for (const strategy of strategies) scenes.push(new Cavern(device,format,strategy,origins))
    const camera = {...entrance(),pitch:-.4}
    const counts = []
    for (const pose of [camera,{...camera,z:8,yaw:1.3}]) {
      const all = await snapshot(device,scenes[0],pose,false)
      check(all.submitted === 1000 && (pose !== camera || all.coverage[1000]), 'wide identity missing')
      counts.push(all.coverage.slice(1).filter(Boolean).length)
      for (const scene of scenes) {
        const actual = await snapshot(device,scene,pose)
        check(actual.pixels.every((v,i) => v === all.pixels[i]), 'wide selection mismatch')
      }
    }
    for (let round=0; round<9; round++) {
      const row = []
      for (let j=0; j<3; j++) {
        const index = (round+j)%3, start = performance.now()
        const draw = scenes[index].draw(target,camera)
        const sent = performance.now()
        await device.queue.onSubmittedWorkDone()
        const done = performance.now()
        check(!draw.rebuilt && draw.uploaded === [32080,4080,80][index], 'wide upload mismatch')
        row[index] = [sent-start,done-start]
      }
      if (round) rows.push(row.flat())
    }
    return {rows,counts}
  } finally { for (const scene of scenes) scene.dispose() }
}

// Vary the updated prefix, not the allocation, GPU read workload or scene.
export async function crossing_trials(device,scene,target) {
  const sizes = [0,32000,320000,3200000], data = new Uint32Array(800000)
  const source = device.createBuffer({size:data.byteLength,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.STORAGE})
  const sums = device.createBuffer({size:12500*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC})
  const read = device.createBuffer({size:sums.size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
  const rows = []
  try {
    const module = device.createShaderModule({code:`
      @group(0) @binding(0) var<storage,read> data:array<u32>;
      @group(0) @binding(1) var<storage,read_write> sums:array<u32>;
      @compute @workgroup_size(64) fn consume(@builtin(global_invocation_id) gid:vec3u) {
        if gid.x>=12500u { return; }
        var value=0u;
        for(var i=0u;i<64u;i++) { value+=data[gid.x*64u+i]; }
        sums[gid.x]=value;
      }`})
    const pipeline = device.createComputePipeline({layout:'auto',compute:{module,entryPoint:'consume'}})
    const group = device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[source,sums].map((buffer,binding)=>({binding,resource:{buffer}}))})
    const pose = entrance()
    for (let round=0; round<9; round++) {
      const row = []
      for (let j=0; j<4; j++) {
        const index = (round+j)%4, count = sizes[index]/4
        const encoder = device.createCommandEncoder(), pass = encoder.beginComputePass()
        pass.setPipeline(pipeline)
        pass.setBindGroup(0,group)
        pass.dispatchWorkgroups(196)
        pass.end()
        const commands = encoder.finish(), start = performance.now()
        data.fill(1+4*round+j,0,count)
        const packed = performance.now()
        if (count) device.queue.writeBuffer(source,0,data,0,count)
        const written = performance.now()
        device.queue.submit([commands])
        scene.draw(target,pose)
        await device.queue.onSubmittedWorkDone()
        const done = performance.now()
        row[index] = [packed-start,written-packed,done-written,done-start]
        const copy = device.createCommandEncoder()
        copy.copyBufferToBuffer(sums,0,read,0,sums.size)
        device.queue.submit([copy.finish()])
        await read.mapAsync(GPUMapMode.READ)
        const values = new Uint32Array(read.getMappedRange())
        let total = 0
        for (let i=0; i<data.length; i++) {
          total += data[i]
          if (i%64 === 63) {
            check(values[Math.floor(i/64)] === total,'transfer checksum mismatch')
            total = 0
          }
        }
        read.unmap()
      }
      if (round) rows.push(row.flat())
    }
    return rows
  } finally { read.destroy(); sums.destroy(); source.destroy() }
}

function portable() {
  const el = id => document.getElementById(id)
  const run = el('run'), cancel = el('cancel'), power = el('power')
  const report = el('report'), save = el('save'), progress = el('progress')
  const clear = () => {
    if (save.hasAttribute('href')) URL.revokeObjectURL(save.href)
    save.removeAttribute('href')
    save.hidden = true
    report.value = ''
  }
  let stop
  cancel.onclick = () => stop?.('Cancelled. Ready to retry.')
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop?.('Window hidden. Keep it visible and retry.')
  })
  window.addEventListener('pagehide', () => { stop?.('Interrupted. Retry.'); clear() })
  run.onclick = async () => {
    if (run.disabled) return
    clear()
    const preference = power.value
    run.disabled = power.disabled = true
    cancel.disabled = false
    let device, scene, target, reason = '', stage = 'adapter'
    const fail = message => {
      if (reason) return
      reason = message
      if (stop === fail) progress.textContent = reason
      device?.destroy()
    }
    stop = fail
    const timer = setTimeout(() => fail('Timed out. Reload before retrying.'),90000)
    try {
      progress.textContent = 'Requesting WebGPU…'
      if (document.hidden) return fail('Keep the window visible and retry.')
      if (!navigator.gpu) return fail('WebGPU unavailable. Use a current WebGPU browser with local file support.')
      const adapter = await navigator.gpu.requestAdapter(preference === 'default' ? {} : {powerPreference:preference})
      if (!adapter || reason) return fail('No WebGPU adapter. Check hardware acceleration or try browser default.')
      stage = 'device'
      device = await adapter.requestDevice()
      if (reason) return
      device.addEventListener('uncapturederror', () => fail('GPU error. No report saved.'),{once:true})
      void device.lost.then(() => { if (stop === fail) fail('Device lost. Reload and retry.') })
      device.pushErrorScope('validation')
      const format = navigator.gpu.getPreferredCanvasFormat()
      target = device.createTexture({size:[1152,720],format,usage:GPUTextureUsage.RENDER_ATTACHMENT})
      scene = new Cavern(device,format)
      stage = 'population'
      progress.textContent = '1/2 · Checking 1,000 crystal identities and comparing three submission strategies…'
      const {rows,counts} = await population_trials(device,target,format)
      if (reason) return
      stage = 'transfer'
      progress.textContent = '2/2 · Varying the upload and checking GPU sums…'
      const crossing = await crossing_trials(device,scene,target)
      if (await device.popErrorScope()) return fail('GPU validation failed. No report saved.')
      if (reason) return
      const valid = (samples,width) => samples.length === 8 && samples.every(row => row.length === width &&
        row.every(n => Number.isFinite(n) && n >= 0 && n < 5000))
      check(valid(rows,6) && valid(crossing,16),'Invalid samples')
      const json = JSON.stringify({study:'frea-crossing-v1',preference,format,size:[1152,720],warmups:1,units:'ms',
        visible_counts:counts,strategies:['pack','index','gpu'],strategy_columns:['submit','completion'],strategy_samples:rows,
        upload_bytes:[0,32000,320000,3200000],upload_columns:['fill','write','remaining','total'],upload_samples:crossing},null,2)
      report.value = json
      save.href = URL.createObjectURL(new Blob([json],{type:'application/json'}))
      save.hidden = false
      progress.textContent = 'Complete · 8 rounds. Review and save locally. Zero intervals are unresolved.'
    } catch {
      fail('Comparison failed at '+stage+'. No report saved. Check WebGPU and retry.')
    } finally {
      clearTimeout(timer)
      stop = undefined
      scene?.dispose()
      target?.destroy()
      device?.destroy()
      run.disabled = power.disabled = false
      cancel.disabled = true
    }
  }
}

if (document.getElementById('power')) portable()
