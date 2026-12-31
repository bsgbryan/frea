// Local compiler and newly emitted worker inputs · Mira (ChatGPT) for Bryan Maynard.
import { test, expect } from 'bun:test'
import { press_page, page, verify } from '../../bin/evening'
import { prepare } from '../../scratch/press'
import { instance, unpack } from '../../scratch/window'

const dir=(process.env.FREA_LEGION_FIXTURE || '../legion')+'/target/drop/press/'
const bytes=await Bun.file(dir+'press.wasm').arrayBuffer()

test('pin, separate worlds and publication bounds',async()=>{
  const html=await press_page()
  expect(html).toContain('Build &amp; walk')
  expect(html).toContain(Buffer.from(bytes).toString('base64'))
  expect(html).toContain("connect-src 'none'")
  expect(html).not.toContain('id="bridge"')
  expect(await page()).not.toContain(Buffer.from(bytes).toString('base64'))
  expect(await press_page()).toBe(html)
  for(const label of ['walk','cautious']) {
    const built=await Bun.file(dir+'wasm/C-'+label).arrayBuffer()
    expect(html).not.toContain(Buffer.from(built).toString('base64'))
    expect(()=>prepare(built)).toThrow('interface')
  }
  expect(()=>verify(new Uint8Array(bytes),'')).toThrow('Unreviewed')
  for(const size of [0,16385]) expect(()=>prepare(new ArrayBuffer(size))).toThrow('size')
})

test('one compiler emits fresh independent code and recovers without invalidating prior outputs',async()=>{
  const compile=prepare(bytes), slow=compile(641)
  for(const limit of [-1,NaN,2.5,Infinity,642,2**32]) expect(()=>compile(limit)).toThrow('whole')
  const fast=compile(0)
  expect(fast).not.toEqual(slow)
  expect(compile(641)).toEqual(slow)
  for(const [index,name] of ['walk','cautious'].entries()) {
    const control=instance(await Bun.file(dir+'wasm/C-'+name).arrayBuffer())
    const emitted=instance(index ? slow : fast)
    expect(emitted.reset()).toBe(control.reset())
    for(let t=1;t<=240;t++) {
      expect(emitted.advance(1)).toBe(-1n)
      expect(emitted.advance(0)).toBe(control.advance(0))
    }
  }
  const start=performance.now()
  for(let i=0;i<128;i++) {
    const w=instance(compile(250))
    w.reset()
    for(let t=1;t<=140;t++) {
      const v=unpack(w.advance(0))
      if (t===40 || t===92 || t===140) expect(v.duration).toBe(t===40 ? 13 : t===92 ? 8 : 0)
      if (t===140) expect(v.feet).toEqual([640,640])
    }
  }
  expect(performance.now()-start).toBeLessThan(2500)
})
