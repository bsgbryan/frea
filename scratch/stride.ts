// Somewhere to Be · Frea scratch locomotion by Mira (ChatGPT) for Bryan Maynard.
import { solve } from './leg'

export const stride = .84, boundary = 4.2
const ease = (t: number) => t*t*(3-2*t)
const bounded = (v: number, min: number, max: number) => Number.isFinite(v) && v>=min && v<=max

type Step = {index:number, start:number, end:number, phase:number, duration:number, lift:number}
type Status = 'resting' | 'walking' | 'turning' | 'arrived' | 'blocked'

// The two lanes are separated in depth. Longitudinal coordinates can coincide.
export class Walker {
  readonly feet = [-3.2,-3.2]
  goal = -3.2
  gap = .54
  rise = .2
  energy = .6
  facing = 1
  status: Status = 'resting'
  step?: Step
  landed = 0
  private next = 0
  private speed = 0

  ground(x: number) {
    // Extend the profile through empty space only to guide the swinging toe.
    const u = Math.min(1,Math.max(0,x/Math.max(.12,this.gap)+.5))
    return this.rise*ease(u)+.08*Math.sin(2*x)
  }

  terrain(gap: number, rise: number) {
    if (!bounded(gap,0,1.6) || !bounded(rise,-.32,.32)) throw new RangeError('Invalid river profile')
    // Never remove committed support or a promised landing. A wider river
    // can still stop the next step, even when a journey is already underway.
    if (this.feet.some(x=>Math.abs(x)<gap/2) || (this.step && Math.abs(this.step.end)<gap/2)) return false
    this.gap = gap
    this.rise = rise
    if (this.status==='blocked') this.plan()
    return true
  }

  seek(x: number) {
    if (!bounded(x,-boundary,boundary)) throw new RangeError('Destination outside the path')
    this.goal = x
    // Finish only the committed foothold, never the remainder of an old route.
    if (!this.step) this.plan()
  }

  private plan() {
    const [a,b] = this.feet
    if (a===this.goal && b===this.goal) {
      this.status = 'arrived'
      this.speed = 0
      return
    }
    const dir = Math.sign(this.goal-(a+b)/2) || Math.sign(this.goal-a)
    if (this.facing!==dir) {
      this.status = 'turning'
      this.speed = 0
      return
    }
    const index = a===b ? this.next : Math.abs(a-this.goal)>=Math.abs(b-this.goal) ? 0 : 1
    const start = this.feet[index], support = this.feet[1-index]
    // Express the next foothold in the direction of travel. Approach the
    // lip before trying a crossing; the river is not a short-cut surface.
    const sign = Math.sign(this.goal-start)
    const edge = this.gap/2
    let end = Math.min(sign*this.goal,sign*support+stride)
    if (Math.abs(end)<edge) end = -edge
    end *= sign
    if (end===start || Math.abs(end-support)>stride+1e-10 || Math.abs(end)<edge || (start===support && end===support)) {
      this.status = 'blocked'
      this.speed = 0
      return
    }
    const remaining = Math.abs(this.goal-(a+b)/2)
    this.speed = Math.min(this.speed+.45,1,.48+remaining*.48)
    const duration = (.65-.32*this.energy)/(.55+.45*this.speed)
    this.step = {index,start,end,phase:0,duration,lift:.23+.16*this.energy}
    this.status = 'walking'
  }

  advance(seconds: number) {
    if (!bounded(seconds,0,.06)) throw new RangeError('Expected a time slice of 0–60 ms')
    if (this.status==='turning') {
      const [a,b] = this.feet
      const dir = Math.sign(this.goal-(a+b)/2) || Math.sign(this.goal-a)
      this.facing += Math.sign(dir-this.facing)*Math.min(Math.abs(dir-this.facing),seconds*5)
      if (Math.abs(dir-this.facing)<1e-10) { this.facing = dir; this.plan() }
    } else if (this.step) {
      const s = this.step
      s.phase = Math.min(1,s.phase+seconds/s.duration)
      if (s.phase===1) {
        this.feet[s.index] = s.end
        this.next = 1-s.index
        this.landed++
        this.step = undefined
        this.plan()
      }
    }
  }

  pose() {
    const s = this.step, u = s ? ease(s.phase) : 0
    const targets = this.feet.map((x,i)=>{
      const moving = s && s.index===i
      if (moving) x += (s.end-x)*u
      return {x,y:this.ground(x)+(moving ? s.lift*4*u*(1-u) : 0)}
    })
    const hip = {x:(targets[0].x+targets[1].x)/2,
      y:Math.min(...targets.map(p=>this.ground(p.x)))+1.48+.06*4*u*(1-u)}
    return {hip,legs:targets.map(p=>solve(hip,p)),swing:s?.index ?? -1,phase:u}
  }
}

export function stand(x: number,y: number,left: number,right: number) {
  const hip = {x,y}
  const legs = [solve(hip,{x:-.56,y:left}),solve(hip,{x:.56,y:right})]
  return {hip,legs,swing:-1,phase:0}
}
