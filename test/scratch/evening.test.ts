// Frea evening checks · Mira (ChatGPT) for Bryan Maynard.
import { expect, test } from 'bun:test'
import { evenings, page, selection, test_digest, verify } from '../../bin/evening'
import { instance, pose, unpack } from '../../scratch/window'

const cards = await evenings()

test('one reviewed page build, no menu choices or narrowing control',async()=>{
  const root = process.env.FREA_LEGION_FIXTURE || '../legion'
  const data = await Bun.file(`${root}/target/drop/place-test.bin`).slice(0,16405).bytes()
  const digest = test_digest
  const place = selection(data,digest)
  expect(place.blue).toBeTrue()
  expect(place.narrow).toBeFalse()
  const html = await page(place)
  expect(html).toContain(place.cards.place)
  for (const other of Object.values(cards)) expect(html).not.toContain(other)
  expect(html).not.toContain('id="bridge"')
  expect(html).not.toContain('Narrow stream')
  expect(html).not.toContain('value="walk"')
  expect(new TextEncoder().encode(html).length).toBeLessThan(65536)
  for (const i of [0,9,data.length-1]) {
    const edited = new Uint8Array(data)
    edited[i]^=1
    expect(()=>selection(edited,digest)).toThrow('digest')
  }
  expect(()=>selection(new Uint8Array(16405),digest)).toThrow('digest')
  expect(await page(selection(data,digest))).toBe(html)
})
const bytes = (name:string) => Uint8Array.from(atob(cards[name]),c=>c.charCodeAt(0)).buffer

test('reject damaged, oversized, wrong-interface and invalid observations before presenting',()=>{
  expect(()=>verify(new Uint8Array(bytes('bank')),'')).toThrow('Unreviewed')
  expect(()=>instance(new ArrayBuffer(16385))).toThrow('size')
  expect(()=>instance(new Uint8Array([0,97,115,109,1,0,0,0]).buffer)).toThrow('interface')
  for (const word of [-1n,1n<<47n,641n,3n<<41n,3n<<30n,1n<<43n]) expect(()=>unpack(word)).toThrow()
  const world=instance(bytes('walk'))
  expect(world.advance(0)).toBe(-1n)
  const initial=world.reset()
  expect(world.advance(1)).toBe(-1n)
  expect(world.view()).toBe(initial)
})

test('real selected journeys keep their contacts, one sound per second and reachable swings',()=>{
  const start=performance.now()
  let count=0
  for (const name of Object.keys(cards)) {
    const world=instance(bytes(name))
    for (let trial=0;trial<10;trial++) {
      world.reset()
      const landings:number[]=[]
      for (let t=1;t<=200;t++) {
        const word=world.advance(name==='bank' && t===101 ? 1 : 0)
        const v=unpack(word)
        const sound=name==='silent' || t<40 || t%20 ? 0 : name==='near' ? 2 : 1
        if (v.sound!==sound || word!==world.view()) throw new Error('sound or observation drift')
        if (v.landed>=0) landings.push(t)
        for (const age of [0,12,24,36,50]) {
          const body=pose(v,age)
          count++
          for (const [i,leg] of body.legs.entries()) {
            const {x,y}=leg.foot
            if (!leg.reachable || (i!==v.swing && Math.abs(x*100+320-v.feet[i])>1e-9) ||
              (x>=(v.wide ? .6 : .27) && y<.2-1e-9)) throw new Error('impossible swing or moving support')
          }
        }
      }
      const final=unpack(world.view())
      const target=name==='near' ? 200 : ['missed','silent'].includes(name) ? 0 : 640
      expect(final.feet).toEqual([target,target])
      expect(landings.at(-1)??0).toBe(name==='near' ? 72 : !target ? 0 : name==='bank' ? 157 : name==='cautious' ? 170 : 120)
    }
  }
  const elapsed=performance.now()-start
  console.log('Live IK poses, ms',count,elapsed)
  expect(elapsed).toBeLessThan(2500)
})

test('all six worlds keep the same ordered observations with full, sparse and closed views',()=>{
  for (const name of Object.keys(cards)) {
    const runs=[instance(bytes(name)),instance(bytes(name)),instance(bytes(name))]
    for (const run of runs) run.reset()
    for (let t=1;t<=200;t++) {
      const input=name==='bank' && t===101 ? 1 : 0
      const full=runs[0].advance(input), sparse=runs[1].advance(input), closed=runs[2].advance(input)
      for (const elapsed of [0,16,32,48]) pose(unpack(full),elapsed)
      if (t%3===0) pose(unpack(sparse),0)
      expect(sparse).toBe(closed)
      expect(full).toBe(closed)
    }
  }
})

test('standalone selects only the six pinned worlds and no external resources',async()=>{
  const html=await page()
  expect(Object.keys(cards)).toEqual(['walk','cautious','bank','near','missed','silent'])
  for (const data of Object.values(cards)) expect(html.includes(data)).toBeTrue()
  expect(html).toContain("connect-src 'none'")
  expect(html).toContain('MIT License')
  expect(html).not.toMatch(/<script[^>]*\bsrc=|fetch\(|WebSocket|localStorage|sendBeacon|\/Users\/|Invalid river profile|Destination outside the path/)
  expect(new TextEncoder().encode(html).length).toBeLessThan(65536)
})
