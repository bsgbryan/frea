// Local standalone study by Mira (ChatGPT) for Bryan Maynard. Never build a sibling checkout here.
import { inline_cavern } from './cavern'
import { join } from 'node:path'
import { instance, unpack } from '../scratch/window'

const pins = {
  walk:'0330c8b3116af76c78c65cb4ecfd377a4e2c0d407c670806e3dfd89b84db65a6',
  cautious:'240973d603ddadbc5762f4f6e2468d17a7d263fe7b002e611537202f72b1cb6c',
  bank:'b28726272bbbce7dd00a221245b37687690bbbb4844f10d93fcd2fd321f66684',
  near:'3b18cac19f7340a4b8b5349edf7b9f015226f9784594d3aedfa8be02757ada85',
  missed:'2be97ef0d7c137684a35a4f1bbe6032fa729850a47ec5eac727f81862a5c0616',
  silent:'08f92a8de8a819d1ecdbb57ab5c5dbefdf6a1f2c0a9c9e6ccd32df4296632f50',
}
const root = process.env.FREA_LEGION_FIXTURE || '../legion'
export function verify(bytes: Uint8Array, digest: string) {
  if (!bytes.length || bytes.length>16384 || new Bun.CryptoHasher('sha256').update(bytes).digest('hex')!==digest)
    throw new Error('Unreviewed evening artifact. Verify Legion make test_drop and toolchain before rebuilding.')
}
export async function evenings() {
  const result: Record<string,string> = {}
  for (const [name,digest] of Object.entries(pins)) {
    const input = Bun.file(join(root,'target/drop',`live-${name}.wasm`))
    if (!await input.exists()) throw new Error(`Missing live-${name}.wasm. Run make test_drop in the trusted Legion checkout.`)
    const bytes = await input.slice(0,16385).bytes()
    verify(bytes,digest)
    result[name] = Buffer.from(bytes).toString('base64')
  }
  return result
}
async function bundle(entry: string, define: Record<string,string> = {}) {
  const build = await Bun.build({entrypoints:[entry],define,minify:true,target:'browser',format:'iife'})
  if (!build.success || build.outputs.length!==1) throw new Error(`Could not bundle ${entry}`)
  return build.outputs[0].text()
}
export function selection(data:Uint8Array, digest:string) {
  if (data.length>16404 || !/^[a-f0-9]{64}$/.test(digest) || new Bun.CryptoHasher('sha256').update(data).digest('hex')!==digest)
    throw new Error('Expected the exact digest from this trusted Legion place build')
  const end = data.indexOf(10)
  if (end<0 || end>19) throw new Error('Invalid place header')
  const header = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data.subarray(0,end))
  const fields = /^place\/1 (red|blue) (watch|narrow)$/.exec(header)
  if (!fields) throw new Error('Unsupported place selection')
  const bytes = new Uint8Array(data.subarray(end+1))
  const world = instance(bytes.buffer)
  unpack(world.reset())
  return {blue:fields[1]==='blue', narrow:fields[2]==='narrow', cards:{place:Buffer.from(bytes).toString('base64')}}
}

export async function press_page() {
  const file=Bun.file(join(root,'target/drop/press/press.wasm'))
  if (!await file.exists()) throw new Error('Run make test_press in trusted Legion')
  const bytes=await file.slice(0,16385).bytes()
  verify(bytes,'6db32d109cfc8d3f6e1412c2f1b215e77f6a367198e1b7765c509e74ff73e115')
  const press=await bundle('scratch/press-worker.ts',{COMPILER:JSON.stringify(Buffer.from(bytes).toString('base64'))})
  return page({cards:{place:''},blue:true,narrow:false},press)
}

export async function page(place?:ReturnType<typeof selection>,press='') {
  const narrow = String(place?.narrow ?? true)
  const [cards,worker,original] = await Promise.all([place?.cards ?? evenings(),bundle('scratch/evening-worker.ts',{CAN_NARROW:narrow}),Bun.file('scratch/evening.html').text()])
  let template = original
  if (place) {
    template = template.replace(/<select id="story".*?<\/select>/,'<select id="story" hidden aria-label="Evening"><option value="place">An evening with Nell</option></select>')
      .replace('Choose an evening, then watch.', 'Watch Nell. Turn sound on and restart to hear the evening.')
    if (!place.narrow) template = template.replace('<button id="bridge" disabled>Narrow stream</button>','')
    if (template.includes('value="walk"') || template.includes('id="bridge"')!==place.narrow) throw new Error('Unexpected evening controls')
  }
  if (press) template=template
    .replace('A Window Into <span>Nell’s World</span>', 'How far will <span>Nell</span> walk carefully?')
    .replace('<main>', `<nav aria-label="Pace at the start of each turn">
<label>Wary below <input id="limit" type="number" value="641" min="0" max="641" step="1" style="width:5em;padding:5px;font:inherit;border-radius:6px" aria-describedby="hint"></label>
<button id="print">Build &amp; walk</button><button id="cancel" disabled>Cancel</button>
<output id="proof" aria-live="polite"></output></nav><main>`)
    .replace(/<p>.*?<\/p>/,'<p id="hint">Try 0 for eager steps, 250 for a change on the way, or 641 for wary steps throughout. The leading foot starts at 0 and finishes at 640.</p>')
  const license = await Bun.file(join(root,'LICENSE-MIT')).slice(0,4097).bytes()
  verify(license,'0048aeb112c9266740e87c9a7d889ff677084f0655c4fd09d2b56d2232dbbf42')
  const main = await bundle('scratch/evening.ts',{PRESS:JSON.stringify(press),EVENINGS:JSON.stringify(cards),WORLD:JSON.stringify(worker),BLUE_SCARF:String(place?.blue ?? false),CAN_NARROW:narrow})
  const html = inline_cavern(template,main,'evening')
  return `${html}\n<!-- Local experiment · embedded Legion journey modules · MIT OR Apache-2.0\n${new TextDecoder().decode(license)}-->\n`
}
export const test_digest = '57b9ffea37ff90a775cd0813c38ec2201e1414d06298cdcb1cd9b6e47f9b26b0'
async function test_place() {
  const data = await Bun.file(join(root,'target/drop/place-test.bin')).slice(0,16405).bytes()
  return selection(data,test_digest)
}

if (import.meta.main && Bun.argv[2]==='--press') {
  const html=await press_page()
  if (new TextEncoder().encode(html).length>65536) throw new Error('Press exceeds 64 KiB')
  await Bun.write('build/press.html',html)
  console.log('Open build/press.html · edit a pace offline')
} else if (import.meta.main && Bun.argv[2]==='--test-place') {
  await Bun.write('build/place-test.html',await page(await test_place()))
} else if (import.meta.main && Bun.argv[2]==='--place') {
  if (Bun.argv.length!==4) throw new Error('Run make place in trusted Legion, then bun run place DIGEST')
  const data = await Bun.file(join(root,'target/drop/place.bin')).slice(0,16405).bytes()
  const html = await page(selection(data,Bun.argv[3]))
  if (new TextEncoder().encode(html).length>65536) throw new Error('Place exceeds 64 KiB')
  await Bun.write('build/place.html',html)
  console.log('Open build/place.html · one authored evening')
} else if (import.meta.main) {
  await Bun.write('build/evening.html',await page())
  console.log('Open build/evening.html · six verified Legion worlds, no server')
}
