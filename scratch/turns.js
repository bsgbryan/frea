// Frea · portable first-motion study by Mira (ChatGPT) for Bryan Maynard.
import { mount } from './cavern'

const el = id => document.getElementById(id)
const canvas = el('route'), status = el('status'), progress = el('progress')
const run = el('run'), cancel = el('cancel'), save = el('save'), policy = el('policy')
status.textContent = ''
const lifetime = new AbortController()
let active = false, timer, frame, observer, url
const key = (key,down) => canvas.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup',{key}))
function stop(message) {
  if (!active) return
  active = false
  observer.disconnect()
  cancelAnimationFrame(frame)
  clearTimeout(timer)
  for (const name of ['w','s','ArrowRight']) key(name,false)
  if (!url) lifetime.abort()
  cancel.disabled = true
  progress.textContent = message
}
cancel.onclick = () => stop('Cancelled. Reload to retry.')
document.addEventListener('visibilitychange',() => { if (document.hidden) stop('Interrupted. Reload to retry.') })
window.addEventListener('pagehide',() => {
  stop('Interrupted. Reload to retry.')
  if (url) URL.revokeObjectURL(url)
})
run.onclick = () => {
  if (run.disabled || document.hidden) return
  active = run.disabled = policy.disabled = true
  cancel.disabled = false
  const strategy = policy.value, start = performance.now()
  const changes = [], limits = [], pending = []
  // Completion promises are ordered on this queue. Keep at most three timestamps.
  const study = {
    sent(at,capacity) {
      const change = changes.at(-1)
      if (change && change.submit_ms===null) {
        if (change.slot_ms===null) return fail()
        change.submit_ms = at-change.at
        change.limit_changed = capacity!==change.capacity
      }
      pending.push(at)
    },
    available(at,count,capacity,completed) {
      if (completed) pending.shift()
      const change = changes.at(-1)
      if (change && change.slot_ms===null && count<capacity) change.slot_ms = at-change.at
    }
  }
  let callbacks = 0, stable = 0, last, stopped, restarted, input, first, initial, restart_z
  const fail = () => stop('Incomplete walk. Reload to retry.')
  timer = setTimeout(fail,20000)
  // Observe the entrance submission, not the later completion promise.
  observer = new MutationObserver(() => {
    if (!active || status.textContent || !canvas.walkState) return
    observer.disconnect()
    initial = canvas.walkState.pending
    input = performance.now()
    key('w',true)
    frame = requestAnimationFrame(step)
  })
  observer.observe(status,{childList:true})
  mount(canvas,status,strategy,lifetime.signal,study).then(() => {
    if (!canvas.walkState) fail()
  },error => {
    status.textContent = error.message
    fail()
  })
  function step() {
    if (!active) return
    if (document.hidden || status.textContent || ++callbacks>600) return fail()
    const state = canvas.walkState, now = performance.now()
    if (state.pending!==pending.length || state.peak>3 || state.grain) return fail()
    if (limits.at(-1)?.[1]!==state.capacity) limits.push([callbacks,state.capacity])
    if (first===undefined && state.drawn > -2.2) first = now
    const change = changes.at(-1)
    if (change && change.response_ms===null && (change.direction*(state.drawn-change.z)>0))
      change.response_ms = now-change.at
    if (callbacks===32 || callbacks===64) {
      const reverse = callbacks===32
      changes.push({direction:reverse ? -1 : 1,pending:state.pending,capacity:state.capacity,z:state.drawn,at:now,
        oldest_ms:pending.length ? now-pending[0] : null,newest_ms:pending.length ? now-pending.at(-1) : null,
        slot_ms:state.pending<state.capacity ? 0 : null,submit_ms:null,limit_changed:false,response_ms:null})
      key(reverse ? 'w' : 's',false)
      key(reverse ? 's' : 'w',true)
      key('ArrowRight',reverse)
    }
    if (callbacks===96) {
      key('w',false)
      stopped = state.pending
    }
    if (callbacks===98) {
      restarted = state.pending
      restart_z = state.drawn
      key('s',true)
    }
    if (callbacks===120) key('s',false)
    if (callbacks>120 && state.ready && !state.pending) {
      if (last && (state.drawn!==last.drawn || state.yaw!==last.yaw || state.views!==last.views)) return fail()
      last = state
      if (++stable===6) {
        if (first===undefined || first>=changes[0].at || state.yaw<=0 || !changes.every(c=>c.response_ms!==null) || state.drawn>=restart_z) return fail()
        const report = {study:'frea-turns-v1',strategy,units:'ms',initial_pending:initial,entrance_ms:input-start,
          first_motion_ms:first-start,after_input_ms:first-input,stopped,restarted,final_z:state.drawn,yaw:state.yaw,
          limits,changes:changes.map(({at,z,...sample})=>sample),
          walk:canvas.walkReport()}
        url = URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}))
        save.href = url
        save.download = `frea-turns-${strategy}.json`
        save.hidden = false
        stop('Complete. Save before reloading.')
        return
      }
    }
    frame = requestAnimationFrame(step)
  }
}
