// Frea · A foot on uneven ground. Original procedural illustration by Mira (ChatGPT).
import { ground, placement, solve, stance, type Point } from './leg'

function study(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, state: HTMLOutputElement) {
  const slider = (id: string) => {
    const input = document.getElementById(id)
    if (!(input instanceof HTMLInputElement)) throw new Error('Missing slider')
    return input
  }
  const across = slider('across'), height = slider('height'), rise = slider('rise'), angle = slider('angle')
  const button = (id: string) => {
    const control = document.getElementById(id)
    if (!(control instanceof HTMLButtonElement)) throw new Error('Missing button')
    return control
  }
  const step = button('step'), reset = button('reset')
  let from = -stance, start = 0, frame = 0, progress = 0, sin = 0, cos = 1
  let pose = solve({x:0,y:1},placement(from,0,0))
  const project = (x: number,y: number,z = 0): Point => ({
    x:560+205*(cos*x-sin*z),y:535-194*y+66*(sin*x+cos*z)
  })
  const path = (points: Point[], fill: string) => {
    ctx.beginPath()
    for (const p of points) ctx.lineTo(p.x,p.y)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  }
  const line = (a: Point,b: Point,width: number,color: string) => {
    ctx.beginPath()
    ctx.moveTo(a.x,a.y)
    ctx.lineTo(b.x,b.y)
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  const disc = (p: Point,r: number,color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(p.x,p.y,r,0,Math.PI*2)
    ctx.fill()
  }
  const sky = ctx.createLinearGradient(0,0,0,700)
  sky.addColorStop(0,'#102134')
  sky.addColorStop(.72,'#386065')
  sky.addColorStop(1,'#102332')
  function draw() {
    const bank = rise.valueAsNumber
    sin = Math.sin(angle.valueAsNumber*Math.PI/180)
    cos = Math.cos(angle.valueAsNumber*Math.PI/180)
    pose = solve({x:across.valueAsNumber,y:height.valueAsNumber},placement(from,progress,bank))
    ctx.fillStyle = sky
    ctx.fillRect(0,0,1120,700)
    for (let i=1;i<90;i++) disc({x:i*431%1120,y:i*i*47%340},i%3===0 ? 1.6 : .8,'#d0ffef88')
    disc({x:909,y:127},82,'#ffdf9320')
    disc({x:909,y:127},58,'#ffe1a8')
    for (let layer=0;layer<3;layer++) {
      const ridge = [{x:0,y:700}]
      for (let i=0;i<=40;i++) ridge.push({x:28*i,y:295+layer*70+65*Math.sin(i*.31+layer*2)+29*Math.sin(i*1.3)})
      ridge.push({x:1120,y:700})
      path(ridge,['#365563','#224150','#142e3c'][layer])
    }
    // Orthographic strips share the exact profile sampled by the foot.
    const surface = (x: number,z: number,offset=0) => project(x,ground(x,bank)+offset,z)
    for (let i=0;i<48;i++) {
      const j = sin>=0 ? i : 47-i, a = (j-24)*.08, b = a+.08
      const left = surface(a,.52), right = surface(b,.52)
      path([left,right,surface(b,.52,-.58),surface(a,.52,-.58)],['#16313c','#193743','#18333f'][j%3])
      path([surface(a,-.52),surface(b,-.52),right,left],j%4===0 ? '#33746c' : '#316860')
      line(left,right,4,'#72bda0')
      line(surface(a,0),surface(b,0),2,'#79bda8')
      if (j%4===0) line(surface(a,-.52),left,1,'#73bcac')
    }
    const point = (p: Point) => project(p.x,p.y)
    const hip = point(pose.hip), knee = point(pose.knee), foot = point(pose.foot), target = point(pose.target)
    for (const x of [-stance,stance]) {
      const p = surface(x,0)
      ctx.beginPath()
      ctx.ellipse(p.x,p.y,46,14,0,0,Math.PI*2)
      ctx.fillStyle = '#112c37'
      ctx.fill()
      ctx.strokeStyle = '#86b5ae'
      ctx.lineWidth = 2
      ctx.stroke()
    }
    ctx.lineCap = 'round'
    const link = (a: Point,b: Point) => {
      for (const [width,color] of [[38,'#0a1723'],[30,'#287a80'],[18,'#64cebe'],[5,'#c0fbea']] as const)
        line(a,b,width,color)
    }
    link(hip,knee)
    link(knee,foot)
    if (!pose.reachable) {
      ctx.setLineDash([7,7])
      line(foot,target,4,'#ff9069')
      ctx.setLineDash([])
    }
    for (const joint of [hip,knee,foot]) {
      const r = joint===hip ? 30 : joint===knee ? 23 : 14
      disc(joint,r+4,'#0b1925')
      disc(joint,r,'#d68952')
      disc({x:joint.x-2,y:joint.y-3},r*.88,'#ffda90')
      disc(joint,r*.58,'#173647')
      disc(joint,r*.31,'#9aefda')
    }
    ctx.beginPath()
    ctx.arc(target.x,target.y,24,0,Math.PI*2)
    ctx.strokeStyle = pose.reachable ? '#b5ffe1' : '#ff9069'
    ctx.lineWidth = 4
    ctx.stroke()
    const message = !pose.reachable ? `Out of reach · gap ${pose.miss.toFixed(3)} units` :
      step.disabled ? 'Stepping' : `Planted · ${from<0 ? 'left' : 'right'} bank`
    if (state.value!==message) state.value = message
  }
  Object.defineProperty(canvas,'leg',{get:() => structuredClone({...pose,progress,from})})
  function tick(now: number) {
    progress = Math.min(1,Math.max(0,(now-start)/1800))
    if (progress===1) {
      from = -from
      progress = frame = 0
      step.disabled = false
    } else frame = requestAnimationFrame(tick)
    draw()
  }
  function stop() {
    cancelAnimationFrame(frame)
    frame = progress = 0
    step.disabled = false
  }
  step.onclick = () => {
    if (frame || document.hidden) return
    step.disabled = true
    start = performance.now()
    frame = requestAnimationFrame(tick)
  }
  reset.onclick = () => {
    stop()
    from = -stance
    for (const input of [across,height,rise,angle]) input.value = input.defaultValue
    draw()
  }
  document.addEventListener('visibilitychange',() => {
    if (document.hidden && frame) { stop(); draw() }
  })
  for (const input of [across,height,rise,angle]) input.oninput = draw
  const drag = (event: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect()
    across.valueAsNumber = ((event.clientX-bounds.left)*1120/bounds.width-560)/(205*cos)
    height.valueAsNumber = (535+66*sin*across.valueAsNumber-(event.clientY-bounds.top)*700/bounds.height)/194
    draw()
  }
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button!==0) return
    canvas.setPointerCapture(event.pointerId)
    drag(event)
  }
  canvas.onpointermove = event => { if (canvas.hasPointerCapture(event.pointerId)) drag(event) }
  draw()
}

const canvas = document.getElementById('scene'), state = document.getElementById('state')
if (canvas instanceof HTMLCanvasElement && state instanceof HTMLOutputElement) {
  const ctx = canvas.getContext('2d')
  if (ctx) study(canvas,ctx,state)
  else state.value = 'Canvas unavailable. Enable 2D canvas and reload.'
}
