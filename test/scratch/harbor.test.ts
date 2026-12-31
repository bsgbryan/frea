// Independent public predictions from Legion's authoring/harbor/predictions.md.
// Mira (ChatGPT) for Bryan Maynard. No private development probes in the visitor.
import { expect, test } from 'bun:test'
import { checked, harbor_page, inputs, test_digest, visitor_page } from '../../bin/harbor'
import { harbor, reading, unpack } from '../../scratch/harbor-view'
import { prepare } from '../../scratch/press'

const root=(process.env.FREA_LEGION_FIXTURE || '../legion')+'/target/harbor/'
const {catalog,compiler}=await inputs()
const compile=prepare(new Uint8Array(compiler).buffer,'harbor')
const encode=(bytes:ArrayBuffer|Uint8Array)=>Buffer.from(new Uint8Array(bytes)).toString('base64')
const load=(case_name:string)=>Bun.file(root+case_name+'/wasm/C.wasm').arrayBuffer()

test('one local program, a separate editor, reviewed bytes and no remote resources',async()=>{
  const original=await load('12')
  const text=await Bun.file(root+'town.json').bytes()
  const visit=await visitor_page(text,new Uint8Array(original),test_digest)
  const editor=await harbor_page()
  expect(await harbor_page()).toBe(editor)
  for (const html of [visit,editor]) {
    expect(html).toContain("connect-src 'none'")
    expect(html).toContain('MIT OR Apache-2.0')
    expect(new TextEncoder().encode(html).length).toBeLessThanOrEqual(131072)
  }
  expect(visit).toContain(encode(original))
  expect(visit).not.toContain(encode(compiler))
  expect(visit).not.toContain('Author’s desk')
  expect(visit).not.toContain('Tavi’s promise')
  expect(editor).toContain(encode(compiler))
  expect(editor).not.toContain(encode(original))
  for (const id of [0,1,2]) expect(editor).not.toContain(encode(compile(id)))
  const bad=new Uint8Array(original.slice(0))
  bad[bad.length-1]^=1
  expect(()=>visitor_page(text,bad,test_digest)).toThrow('exact digest')
  expect(()=>checked(text,'',65536)).toThrow('Unreviewed harbor input')
  expect(checked(compiler,new Bun.CryptoHasher('sha256').update(compiler).digest('hex'),compiler.length)).toEqual(compiler)
  expect(()=>checked(compiler,'',compiler.length-1)).toThrow('Unreviewed harbor input')
})

test('reject malformed views, mismatched modules, invalid reading and recover the original',()=>{
  const first=compile(0)
  for(const pick of [3,642,-1,NaN,Infinity,.5]) expect(()=>compile(pick)).toThrow('prepared reading')
  for(const size of [0,65537]) {
    expect(()=>harbor(new ArrayBuffer(size))).toThrow('size')
    expect(()=>prepare(new ArrayBuffer(size),'harbor')).toThrow('size')
  }
  expect(()=>harbor(new Uint8Array(compiler).buffer)).toThrow('interface')
  expect(()=>prepare(first,'harbor')).toThrow('interface')
  expect(()=>reading('{}')).toThrow('edition')
  for (const [patch,issue] of [
    [{day:Array(10).fill(32)},'signal'],
    [{people:Array(12).fill({})},'portrait'],
    [{places:Array(5).fill({name:'Island'})},'district'],
  ] as const) expect(()=>reading(JSON.stringify({...catalog,...patch}))).toThrow(issue)
  for (const code of [-1n,1n<<60n,5n,24n]) expect(()=>unpack(code)).toThrow('Invalid harbor')
  expect(compile(0)).toEqual(first)
  expect(compile(1)).not.toEqual(compile(2))
  expect(compile(1)).not.toEqual(first)
  expect(compile(2)).not.toEqual(first)
  expect(catalog.places.flatMap(p=>p.details)).toHaveLength(19)
})

test('12 occupations, Teo’s location, hidden promise and new work on the fifth beat',async()=>{
  const signals=[0,8,2,0,4,16,1,0,12,2]
  const home=[0,0,0,1,1,2,2,2,3,3,4,4]
  // Authored public work after each change in portrait order. Tavi's anxious
  // work always projects as counting. All private reasons stay in Legion.
  const work=['000000000000','210101020000','210211020021','210211020021','210221021021',
    '110111111111','222222222222','222222222222','210121221222','210211221221']
  expect(catalog.day).toEqual([0,8,0,0,4,16,1,0,12,0])
  for (const [id,path] of ['12','tavi','iva'].entries()) {
    const world=harbor(compile(id)), reference=harbor(await load(path))
    const initial=world.snapshot()
    expect(initial).toBe(reference.snapshot())
    for (const [i,input] of catalog.day.entries()) {
      const before=world.snapshot()
      expect(world.step(32)).toBe(-1)
      expect(world.snapshot()).toBe(before)
      expect(world.step(input)).toBe(signals[i])
      expect(reference.step(input)).toBe(signals[i])
      expect(world.signals()).toBe(signals[i])
      expect(world.snapshot()).toBe(reference.snapshot())
      const jobs=i===4 && id===2 ? '110221021021' : work[i]
      for (const actor of unpack(world.snapshot())) {
        const {id:index,place,job}=actor
        expect(job).toBe(Number(jobs[index]))
        expect(place).toBe(index===1 && job===1 ? 1 : home[index])
        expect(world.view(index)).toBe(place+8*job)
      }
    }
    expect(world.view(12)).toBe(-1)
    expect(world.reset()).toBe(0)
    expect(world.snapshot()).toBe(initial)
    // A different morning makes the promise observable without revealing a thought.
    world.step(1); world.step(8)
    expect(world.view(2)).toBe(id===1 ? 0 : 16)
  }
})

test('repeated local edits, fixed runtime memory and bounded updates',()=>{
  const first=compile(0)
  const started=performance.now()
  for (let i=0;i<192;i++) {
    const world=harbor(compile(i%3))
    const size=world.memory.buffer.byteLength
    for (const cue of catalog.day) world.step(cue)
    expect(world.memory.buffer.byteLength).toBe(size)
    expect(world.signals()).toBe(2)
    expect(world.view(1)).toBe(9)
  }
  expect(performance.now()-started).toBeLessThan(2500)
  expect(compile(0)).toEqual(first)
})
