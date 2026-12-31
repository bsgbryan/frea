// Frea · geometric and journey oracles by Mira (ChatGPT) for Bryan Maynard.
import { expect, test } from 'bun:test'
import { Walker, stand } from '../../scratch/stride'
import { inline_cavern } from '../../bin/cavern'

function finish(w: Walker) {
  for (let i=0;i<1500 && (w.step || w.status==='turning');i++) w.advance(1/60)
  expect(['arrived','blocked']).toContain(w.status)
}

test('shared hip reaches both banks or explicitly misses without stretching',()=>{
  const p = stand(0,1.4,-.2,.3)
  expect(p.legs.map(l=>l.foot)).toEqual([{x:-.56,y:-.2},{x:.56,y:.3}])
  const q = stand(.6,1.7,-.3,.2)
  expect(q.legs.map(l=>l.reachable)).toEqual([false,true])
  expect(q.legs[0].target.x).toBe(-.56)
})

test('edge of reach, blocked, recovery and river destination',()=>{
  for (const gap of [0,.54,.84,.86,1.6]) {
    const w = new Walker()
    w.terrain(gap,-.32)
    w.seek(3.2)
    finish(w)
    expect(w.status).toBe(gap<=.84 ? 'arrived' : 'blocked')
    if (gap>.84) {
      expect(w.feet.every(x=>x<=-gap/2)).toBe(true)
      expect(w.terrain(.54,.32)).toBe(true)
      finish(w)
    }
    expect(w.feet).toEqual([3.2,3.2])
    w.seek(-3.2)
    finish(w)
    expect(w.feet).toEqual([-3.2,-3.2])
  }
  const w = new Walker()
  w.seek(0)
  finish(w)
  expect(w.status).toBe('blocked')
  expect(w.terrain(.8,.2)).toBe(false)
  w.seek(-2)
  finish(w)
  expect(w.status).toBe('arrived')
})

test('reversal keeps only the committed landing, no stale destination',()=>{
  const w = new Walker()
  w.seek(4)
  w.advance(.05)
  const before = w.pose(), step = w.step
  w.seek(-4)
  expect(w.step).toBe(step)
  expect(w.pose()).toEqual(before)
  finish(w)
  expect(w.feet).toEqual([-4,-4])
  expect(w.landed).toBeLessThan(6)
  expect(w.facing).toBe(-1)
})

test('changing banks, invalid input and a step already in flight',()=>{
  const w = new Walker()
  for (const n of [NaN,Infinity,-20,20]) {
    expect(()=>w.seek(n)).toThrow('Destination outside the path')
    expect(()=>w.terrain(n,0)).toThrow('Invalid river profile')
    expect(()=>w.advance(n)).toThrow('Expected a time slice of 0–60 ms')
  }
  w.seek(3.5)
  for (let i=0;i<200 && w.landed<2;i++) w.advance(.02)
  expect(w.terrain(1.4,-.2)).toBe(false)
  expect(w.gap).toBe(.54)
  expect(w.terrain(1.2,-.2)).toBe(true)
  finish(w)
  expect(w.status).toBe('blocked')
  w.terrain(.6,.32)
  finish(w)
  expect(w.feet).toEqual([3.5,3.5])
})

test('bounded repeated walking preserves support, rigid lengths and reachable contacts',()=>{
  const w = new Walker(), start = performance.now()
  let error = 0
  for (let i=0;i<50000;i++) {
    if (!(i%400)) {
      w.energy = (i/400%5)/4
      w.terrain(.54,i%800 ? .32 : -.32)
      w.seek(i%800 ? -4 : 4)
    }
    const previous = w.pose()
    w.advance(.03)
    const p = w.pose()
    for (const [j,leg] of p.legs.entries()) {
      if (j!==p.swing && previous.swing!==j && leg.foot.x!==previous.legs[j].foot.x) throw new Error('Support slid')
      if (j!==p.swing && Math.abs(leg.foot.x)<w.gap/2) throw new Error('Support in water')
      error = Math.max(error,leg.miss,Math.abs(Math.hypot(leg.knee.x-p.hip.x,leg.knee.y-p.hip.y)-.96),
        Math.abs(Math.hypot(leg.knee.x-leg.foot.x,leg.knee.y-leg.foot.y)-.84))
    }
  }
  const elapsed = performance.now()-start
  console.log('50k slices with before/after checks: ms, max error, steps',elapsed,error,w.landed)
  expect(error).toBeLessThan(1e-9)
  expect(w.landed).toBeGreaterThan(1000)
  expect(elapsed).toBeLessThan(2500)
})

test('offline journey excludes other studies and network paths',async()=>{
  const result = await Bun.build({entrypoints:['scratch/somewhere.ts'],minify:true,target:'browser',format:'iife'})
  expect(result.outputs).toHaveLength(1)
  const page = inline_cavern(await Bun.file('scratch/somewhere.html').text(),await result.outputs[0].text(),'somewhere')
  expect(page).toContain("connect-src 'none'")
  expect(page).not.toMatch(/<script[^>]*\bsrc=|fetch\(|WebAssembly|requestAdapter|frea-walk|WebSocket|localStorage|sendBeacon/)
  expect(new TextEncoder().encode(page).length).toBeLessThan(32768)
})
