// Frea · independent geometric checks by Mira (ChatGPT) for Bryan Maynard.
import { expect, test } from 'bun:test'
import { ground, placement, solve, stance } from '../../scratch/leg'
import { inline_cavern } from '../../bin/cavern'

test('a planted foot admits the positive bend and never stretches', () => {
  const hip = {x:0,y:.84}
  const p = solve(hip,{x:.96,y:0})
  expect(p.knee.x).toBeCloseTo(.96,12)
  expect(p.knee.y).toBeCloseTo(.84,12)
  expect(p.foot).toEqual(p.target)
  for (const [distance,achieved,reachable] of [[0,.12,false],[.1,.12,false],[.12,.12,true],[1.8,1.8,true],[2,1.8,false]] as const) {
    const q = solve({x:0,y:0},{x:0,y:-distance})
    expect(q.foot.y).toBeCloseTo(-achieved,12)
    expect(q.reachable).toBe(reachable)
    expect(q.miss).toBeCloseTo(Math.abs(distance-achieved),12)
  }
})

test('terrain changes during a step without losing the endpoints', () => {
  for (const rise of [-.22,0,.48]) {
    expect(placement(-stance,0,rise)).toEqual({x:-.56,y:0})
    expect(placement(-stance,1,rise)).toEqual({x:.56,y:rise})
    expect(placement(stance,1,rise)).toEqual({x:-.56,y:0})
    expect(placement(-stance,.5,rise).y).toBeCloseTo(.38+rise/2,12)
    for (let i=1;i<100;i++) {
      const p = placement(-stance,i/100,rise)
      expect(p.y).toBeGreaterThan(ground(p.x,rise))
    }
  }
})

test('reject invalid input, then accept a fresh solve', () => {
  for (const bad of [Infinity,-Infinity,NaN,11]) {
    expect(()=>solve({x:bad,y:0},{x:0,y:0})).toThrow('Joint coordinates must be finite and within ±10')
    expect(()=>placement(stance,bad,0)).toThrow('Invalid foothold, step or terrain')
  }
  expect(()=>placement(0,.5,0)).toThrow('Invalid foothold, step or terrain')
  expect(()=>placement(stance,.5,.49)).toThrow('Invalid foothold, step or terrain')
  expect(solve({x:0,y:1},{x:0,y:0}).reachable).toBe(true)
})

test('100k moving targets preserve rigid lengths, bend and closest reach', () => {
  let error = 0, flipped = 0
  const start = performance.now()
  for (let i=0;i<100000;i++) {
    const hip = {x:Math.sin(i*.017),y:1.4+Math.cos(i*.031)}
    const target = placement(stance,i%101/100,.4*Math.sin(i*.003)**2)
    const {knee,foot,miss} = solve(hip,target)
    const a = knee.x-hip.x, b = knee.y-hip.y
    const d = Math.hypot(target.x-hip.x,target.y-hip.y)
    if ((foot.x-hip.x)*b-(foot.y-hip.y)*a < -1e-10) flipped++
    error = Math.max(error,Math.abs(Math.hypot(a,b)-.96),Math.abs(Math.hypot(knee.x-foot.x,knee.y-foot.y)-.84),
      Math.abs(miss-Math.max(0,d-1.8,.12-d)))
  }
  const ms = performance.now()-start
  console.log('100k poses and oracle, ms / max error:',ms,error)
  expect(error).toBeLessThan(1e-10)
  expect(flipped).toBe(0)
  expect(ms).toBeLessThan(2000)
})

test('standalone foot study fits 24 KiB and omits unrelated workloads', async () => {
  const result = await Bun.build({entrypoints:['scratch/foot.ts'],minify:true,target:'browser',format:'iife'})
  expect(result.success).toBe(true)
  expect(result.outputs).toHaveLength(1)
  const page = inline_cavern(await Bun.file('scratch/foot.html').text(),await result.outputs[0].text(),'foot')
  expect(page).toContain("connect-src 'none'")
  expect(page).not.toMatch(/<script[^>]*\bsrc=|fetch\(|WebAssembly|requestAdapter|frea-walk|WebSocket|localStorage|sendBeacon/)
  expect(new TextEncoder().encode(page).length).toBeLessThan(24576)
})
