// Frea · local cadence study by Mira (ChatGPT) for Bryan Maynard.
import { Cavern, draw_status, entrance, walk } from './cavern'

import { Recorder } from './recorder'

function mount(canvas: HTMLCanvasElement) {
  const start = document.querySelector('#start'), stop = document.querySelector('#stop')
  const observer = document.querySelector('#observer'), depth = document.querySelector('#depth')
  const summary = document.querySelector('#summary'), save = document.querySelector('#save')
  if (!(start instanceof HTMLButtonElement && stop instanceof HTMLButtonElement && observer instanceof HTMLSelectElement &&
    depth instanceof HTMLSelectElement && summary instanceof HTMLOutputElement && save instanceof HTMLAnchorElement)) return
  let cancel: ((message: string) => void) | undefined
  const clear = () => {
    if (!save.hidden) URL.revokeObjectURL(save.href)
    save.hidden = true
    save.removeAttribute('href')
    delete summary.dataset.report
  }
  stop.onclick = () => cancel?.('Cancelled · no results. Ready to retry.')
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel?.('Hidden · retry with the window visible.') })
  window.addEventListener('pagehide', () => { cancel?.('Interrupted'); clear() })
  start.onclick = async () => {
    if (start.disabled) return
    clear()
    const mode = observer.value, limit = Number(depth.value)
    if (!['Full','4 Hz','Quiet'].includes(mode) || ![1,3,8].includes(limit)) {
      summary.textContent = 'Invalid walk settings'
      return
    }
    start.disabled = observer.disabled = depth.disabled = true
    stop.disabled = false
    summary.textContent = 'Preparing the walk…'
    let device: GPUDevice | undefined, scene: Cavern | undefined, frame = 0, finished = false
    const context = canvas.getContext('webgpu')
    const timer = setTimeout(() => finish('Walk timed out · retry with the window visible.'),52000)
    const finish = (message: string) => {
      if (finished) return
      finished = true
      cancel = undefined
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      scene?.dispose()
      context?.unconfigure()
      device?.destroy()
      summary.textContent = message
      start.disabled = observer.disabled = depth.disabled = false
      stop.disabled = true
    }
    cancel = finish
    const fail = () => finish('WebGPU interrupted · check acceleration and retry.')
    try {
      if (document.hidden) return finish('Hidden · retry with the window visible.')
      const adapter = await navigator.gpu?.requestAdapter()
      if (finished) return
      if (!adapter || !context) return finish('WebGPU unavailable · use a supported browser.')
      const gpu = await adapter.requestDevice()
      if (finished) { gpu.destroy(); return }
      device = gpu
      gpu.addEventListener('uncapturederror',fail,{once:true})
      void gpu.lost.then(fail)
      const format = navigator.gpu.getPreferredCanvasFormat()
      context.configure({device:gpu,format})
      const cave = new Cavern(gpu,format)
      scene = cave
      const camera = {...entrance(),grain:true}, record = new Recorder(), timing = new Float64Array(2)
      const views = 360
      let pending = 0, view = 0, next = 0, latest = -1
      cave.draw(context.getCurrentTexture(),camera)
      await gpu.queue.onSubmittedWorkDone()
      if (finished) return
      summary.textContent = `${mode} · ${limit} in flight · walking…`
      const publish = () => {
        const data = record.report(), gaps = data.callbacks
        const json = JSON.stringify({study:'frea-rhythm-v1',mode,limit,views,final_z:camera.z,...data})
        summary.dataset.report = json
        save.href = URL.createObjectURL(new Blob([json],{type:'application/json'}))
        save.hidden = false
        finish(`${mode} · limit ${limit} · callback median ${gaps.p50} ms · p99 ${gaps.p99} ms · max ${gaps.max.toFixed(1)} ms · ${gaps.over25} over 25 ms · ${data.blocked} blocked`)
      }
      const tick = (now: number) => {
        if (finished) return
        try {
          const id = record.begin(now,pending,camera.z)
          if (id >= 8000) return finish('Callback budget exhausted · no results.')
          if (pending === limit) {
            record.blocked++
          } else {
            const before = performance.now()
            // Unlike live input, this fixture holds the route fixed by draw ordinal.
            walk(camera,view < views/2 ? .08 : -.08,0,0)
            const result = cave.draw(context.getCurrentTexture(),camera,false,true,undefined,undefined,timing)
            if (result.submitted === null || result.rebuilt) return fail()
            pending++
            record.peak = Math.max(record.peak,pending)
            const update = mode === 'Full' || (mode === '4 Hz' && before >= next)
            record.draw(id,++view,camera.z,result.submitted,before,timing,update)
            if (update) {
              next = before+250
              summary.textContent = draw_status(camera,result.submitted,result.rebuilt,result.uploaded)+` · queue ${latest < 0 ? '…' : latest.toFixed(1)} ms`
            }
            const submitted = timing[1]
            void gpu.queue.onSubmittedWorkDone().then(() => {
              if (finished) return
              latest = performance.now()-submitted
              record.complete(id,latest)
              pending--
              if (view === views && !pending) publish()
            }).catch(fail)
          }
          if (view < views) frame = requestAnimationFrame(tick)
        } catch { fail() }
      }
      frame = requestAnimationFrame(tick)
    } catch { fail() }
  }
}

if (typeof document !== 'undefined') {
  const canvas = document.querySelector('#route')
  if (canvas instanceof HTMLCanvasElement) mount(canvas)
}
