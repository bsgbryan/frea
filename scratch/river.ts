// Shared original riverside illustration from Somewhere to Be · Mira (ChatGPT) for Bryan Maynard.
import type { Point, solve } from './leg'

type Body = {hip:Point,legs:ReturnType<typeof solve>[],swing:number,phase:number}
export function river(c: CanvasRenderingContext2D) {
  let lab = false
  const point = (a: number,b: number,z=0) => {
    const scale = lab ? 137 : 106
    return {x:600+scale*(a+.46*z),y:459-scale*(b-.28*z)}
  }
  const line = (a: Point,b: Point,width: number,color: string) => {
    c.beginPath(); c.moveTo(a.x,a.y); c.lineTo(b.x,b.y)
    c.lineWidth = width; c.strokeStyle = color; c.stroke()
  }
  const polygon = (color: string,...coords: number[]) => {
    c.beginPath()
    for (let i=0;i<coords.length;i+=2) c.lineTo(coords[i],coords[i+1])
    c.fillStyle = color; c.fill()
  }
  const dot = (a: number,b: number,r: number,color: string,h=r) => {
    c.fillStyle = color; c.beginPath(); c.ellipse(a,b,r,h,0,0,Math.PI*2); c.fill()
  }
  const box = (a: number,b: number,w: number,h: number,r: number,color: string) => {
    c.fillStyle = color; c.beginPath(); c.roundRect(a,b,w,h,r); c.fill()
  }
  const navy = '#132334', gold = '#ffd48a', mint = '#93f4db'
  const sky = c.createLinearGradient(0,0,0,460)
  sky.addColorStop(0,'#20234a'); sky.addColorStop(.5,'#9b6380'); sky.addColorStop(1,'#ffba86')
  function landscape(walker: {gap:number,ground:(x:number)=>number}, stance=false, l=0, r=0, simple=false) {
    lab = stance
    c.fillStyle = sky; c.fillRect(0,0,1200,600)
    if (!simple) for (let i=1;i<110;i++) dot(i*479%1200,i*i*31%210,1+i%3*.36,'#fffacd99')
    for (const r of [116,85,58]) dot(872,154,r,r===58 ? '#ffdfa6' : '#ffbe7f20')
    for (let j=0;j<3;j++) {
      const ridge = [0,600]
      for (let i=0;i<=60;i++) ridge.push(i*20,263+60*j+51*Math.sin(i*.18+j*2)+20*Math.sin(i*.49+j)+7*Math.cos(i*2.7))
      polygon(['#674c70','#39395c','#1f384a'][j],...ridge,1200,600)
    }
    if (!simple) for (let i=0;i<52;i++) {
      const a = i*487%1230-12, b = 390+40*Math.sin(i*3), h = 42+i*59%110
      if (Math.abs(a-600)<120) continue
      for (let j=0;j<3;j++) {
        const top = b-h+j*h*.21, width = h*(.11+j*.036)
        polygon(i%3 ? '#183444' : '#224457',a,top,a-width,top+h*.58,a+width,top+h*.58)
      }
    }
    // Reflections narrow towards the horizon; the actual contact line is y=459 at height zero.
    const half = lab ? 0 : walker.gap*53
    if (half) {
      polygon('#4d94ab',587,355,613,355,640+half,600,560-half,600)
      if (!simple) for (let i=0;i<39;i++) {
        const t = i/39, w = 10+(half+22)*t
        box(600+w*(Math.cos(i*64)*.68-.21),358+238*t,w*.44,2,1,i%4 ? '#83c6c9' : '#ffcf99')
      }
    }
    for (const side of [-1,1]) {
      const edge = lab ? 0 : walker.gap/2
      const surface = (a:number) => lab ? (side<0 ? l : r) : walker.ground(a*side)
      const top = []
      for (let i=0;i<=72;i++) {
        const a = edge+(6-edge)*i/72, p = point(side*a,surface(a))
        top.push(p.x,p.y)
      }
      const end = 600+side*740
      polygon('#102737',...top,end,600,600+side*(half+(half ? 40 : 0)),600)
      polygon('#30615c',...top,end,370,600+side*(half ? 13 : 0),355)
      for (let i=0;i<72;i++) line({x:top[2*i],y:top[2*i+1]},{x:top[2*i+2],y:top[2*i+3]},6,'#79bba1')
      if (!simple) for (let i=0;i<55;i++) {
        const a = edge+.12+(i*67%113)/21, p = point(side*a,surface(a))
        const b = p.y-11-(i*17%35)
        line({x:p.x,y:b+9},{x:p.x-2,y:b},2,'#72b99b')
        if (i%3===0) dot(p.x-2,b,3,i%2 ? gold : '#f1afba')
      }
    }
    if (lab) return
    const roof = point(-4.52,walker.ground(-4.52)).y-120
    box(60,roof,114,102,3,'#653f48'); box(78,roof+22,34,80,3,'#322c43')
    box(127,roof+22,30,33,3,gold); box(140,roof+22,4,33,1,'#a26a56')
    box(139,roof-64,18,56,2,'#382d40')
    polygon('#28273e',35,roof+8,115,roof-72,195,roof+8)
    polygon('#bb6052',42,roof-1,115,roof-80,190,roof-1,115,roof-63)
  }
  function lantern(walker: {ground:(x:number)=>number,goal:number}) {
    const lamp = point(4.45,walker.ground(4.45))
    box(lamp.x-4,lamp.y-139,8,139,2,'#53383b'); box(lamp.x-23,lamp.y-168,46,52,8,navy)
    dot(lamp.x,lamp.y-143,54,'#ffc98022'); box(lamp.x-14,lamp.y-159,28,34,6,gold)
    const goal = point(walker.goal,walker.ground(walker.goal))
    dot(goal.x,goal.y,28,'#ffe294',8); dot(goal.x,goal.y,21,navy,4)
    polygon(gold,goal.x-10,goal.y+33,goal.x,goal.y+20,goal.x+10,goal.y+33,goal.x,goal.y+46)
  }
  function character(body: Body, face: number, mood: number, blue = false) {
    const hip = body.hip
    const side = Math.sin(face*Math.PI/2), depth = Math.cos(face*Math.PI/2)
    const moving = !lab && body.swing>=0
    const pulse = moving ? 4*body.phase*(1-body.phase) : 0
    const size = lab ? 1.22 : 1
    c.lineCap = 'round'
    for (const [i,leg] of body.legs.entries()) {
      const z = i ? .17 : -.17
      const a = point(hip.x,hip.y,z), b = point(leg.foot.x,leg.foot.y,z)
      const dx = leg.foot.x-hip.x, dy = leg.foot.y-hip.y
      // Rotate only the knee's perpendicular offset around the hip–foot axis.
      const t = ((leg.knee.x-hip.x)*dx+(leg.knee.y-hip.y)*dy)/(dx*dx+dy*dy)
      const u = hip.x+dx*t, v = hip.y+dy*t
      const k = point(u+side*(leg.knee.x-u),v+side*(leg.knee.y-v),z+depth*Math.hypot(leg.knee.x-u,leg.knee.y-v))
      if (!leg.reachable) {
        const target = point(leg.target.x,leg.target.y,z)
        c.setLineDash([6,6]); line(target,b,4,'#ff966d'); c.setLineDash([])
        dot(target.x,target.y,12,gold); dot(target.x,target.y,8,navy)
      }
      for (const [p,q] of [[a,k],[k,b]]) {
        line(p,q,20*size,navy); line(p,q,12*size,i ? '#74ddc5' : '#418b91')
      }
      dot(k.x,k.y,14*size,navy); dot(k.x,k.y,9*size,i ? gold : '#d19364')
      box(b.x-19+side*5,b.y-10,38,15,7,navy); box(b.x-17+side*5,b.y-6,34,6,3,i ? gold : '#c67a57')
    }
    const p = point(hip.x,hip.y)
    c.save(); c.translate(p.x,p.y); c.scale(size,size)
    c.rotate(side*((moving ? .055 : 0)+(.5-mood)*.14))
    box(-25,-63,50,72,18,navy); box(-19,-54,38,48,13,'#359b97')
    dot(0,-25,10,gold); dot(0,-25,6,'#ffecc2')
    const tail = -side*(55+26*mood+10*pulse)
    polygon(blue ? '#3974dc' : '#df6449',0,-61,tail,-57+20*(1-mood)+7*pulse,tail*.8,-48+22*(1-mood),0,-45)
    box(-29,-68,58,18,8,blue ? '#75cbff' : '#ff9360')
    c.translate(side*6,-88+9*(1-mood)-3*pulse)
    box(-39,-32,78,62,25,navy); box(-34,-28,68,53,22,'#efae64')
    box(-24+side*9,-16,48,31,13,navy)
    for (const offset of [-9,9]) dot(offset+side*12,-1,4,mint,5+3*mood)
    c.restore()
  }
  return {landscape, lantern, character, point, line, dot, box, polygon, navy, gold}
}
