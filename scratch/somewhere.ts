// Somewhere to Be · original procedural riverside study by Mira (ChatGPT) for Bryan Maynard.
import { Walker, boundary, stand } from './stride'
import { river } from './river'

function study(canvas: HTMLCanvasElement, c: CanvasRenderingContext2D) {
  function range(id: string) {
    const input = document.getElementById(id)
    if (!(input instanceof HTMLInputElement)) throw new Error('Missing slider')
    return input
  }
  const mode = document.querySelector('select'), state = document.querySelector('output'), hint = document.querySelector('p')
  const home = document.querySelector('#home'), dock = document.querySelector('#dock'), reset = document.querySelector('#reset')
  const travel = document.querySelector('#travel'), balance = document.querySelector('#balance')
  if (!(mode && state && hint && home instanceof HTMLButtonElement && dock instanceof HTMLButtonElement &&
    reset instanceof HTMLButtonElement && travel instanceof HTMLElement && balance instanceof HTMLElement)) throw new Error('Missing study controls')
  const gap = range('gap'), rise = range('rise'), energy = range('energy')
  const x = range('x'), y = range('y'), left = range('left'), right = range('right')
  const instructions = hint.textContent
  let walker = new Walker(), lab = false, frame = 0, last = 0, note = ''
  const pose = () => lab ? stand(x.valueAsNumber,y.valueAsNumber,left.valueAsNumber,right.valueAsNumber) : walker.pose()
  const art = river(c)
  function draw() {
    const body = pose()
    art.landscape(walker,lab,left.valueAsNumber,right.valueAsNumber)
    if (!lab) art.lantern(walker)
    art.character(body,lab ? 1 : walker.facing,lab ? .5 : walker.energy)
    const miss = body.legs.filter(leg=>!leg.reachable).length
    if (!lab && walker.status==='arrived') note = ''
    const message = lab ? (miss ? `Out of reach · ${miss} contact${miss===1 ? '' : 's'} missed` : 'Both feet planted') :
      `${walker.status==='blocked' ? 'Blocked · choose dry ground or narrow the stream' : walker.status[0].toUpperCase()+walker.status.slice(1)} · stream ${walker.gap.toFixed(2)}`
    if (state.value!==(note || message)) state.value = note || message
  }
  Object.defineProperty(canvas,'journey',{get:()=>structuredClone({body:pose(),goal:walker.goal,status:walker.status,
    feet:walker.feet,landed:walker.landed,facing:walker.facing,gap:walker.gap})})
  const tick = (now: number) => {
    frame = 0
    walker.advance(Math.max(0,Math.min(.06,(now-last)/1000)))
    last = now
    refresh()
  }
  function refresh() {
    draw()
    if (!lab && !frame && !document.hidden && (walker.step || walker.status==='turning')) {
      if (!last) last = performance.now()
      frame = requestAnimationFrame(tick)
    } else if (!frame) last = 0
  }
  const seek = (value: number) => {
    if (lab) return
    note = ''
    walker.seek(Math.max(-boundary,Math.min(boundary,value)))
    refresh()
  }
  canvas.onclick = event => {
    const rect = canvas.getBoundingClientRect()
    seek(((event.clientX-rect.left)*1200/rect.width-600)/106)
  }
  canvas.onkeydown = event => {
    if (lab || !['ArrowLeft','ArrowRight'].includes(event.key)) return
    event.preventDefault()
    seek(walker.goal+(event.key==='ArrowLeft' ? -.4 : .4))
  }
  home.onclick = () => seek(-3.2)
  dock.onclick = () => seek(3.2)
  const restart = () => {
    cancelAnimationFrame(frame)
    frame = last = 0
    walker = new Walker()
    note = ''
    lab = mode.selectedIndex===1
    balance.hidden = !lab
    travel.hidden = home.hidden = dock.hidden = lab
    hint.textContent = lab ? 'Move the hip or either platform. Dashed lines show where the legs cannot reach.' : instructions
    for (const input of [gap,rise,energy,x,y,left,right]) input.value = input.defaultValue
    refresh()
  }
  mode.onchange = restart
  reset.onclick = restart
  for (const slider of [gap,rise,energy,x,y,left,right]) slider.oninput = () => {
    note = ''
    if (!lab) {
      walker.energy = energy.valueAsNumber
      if (!walker.terrain(gap.valueAsNumber,rise.valueAsNumber)) {
        gap.valueAsNumber = walker.gap
        note = 'Ground protected · a foot needs this landing. Reset to widen here.'
      }
    }
    refresh()
  }
  document.addEventListener('visibilitychange',()=>{
    cancelAnimationFrame(frame)
    frame = last = 0
    if (!document.hidden) refresh()
  })
  restart()
}

const canvas = document.getElementById('trail')
if (canvas instanceof HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (context) study(canvas,context)
  else document.querySelector('output')?.replaceChildren('Canvas unavailable. Enable 2D canvas and reload.')
}
