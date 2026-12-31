// Local trusted edition, derived from the evening packager · Mira (ChatGPT).
import { join } from 'node:path'
import { inline_cavern } from './cavern'
import { verify } from './evening'
import { prepare } from '../scratch/press'
import { harbor, reading, type Town } from '../scratch/harbor-view'

const root = process.env.FREA_LEGION_FIXTURE || '../legion'
const compiler_pin='7608d91fc361da6665396857be17090ff4dc4696d2e2d3c33c91c2006af1359b'
const town_pin='72d72fa1119a22dcc186c4eaa72b36e8745e7c9905cd46a393207b38ecf9f337'

export function checked(data:Uint8Array,pin:string,limit:number) {
  if (!data.length || data.length>limit || new Bun.CryptoHasher('sha256').update(data).digest('hex')!==pin)
    throw new Error('Unreviewed harbor input. Check the Legion build and toolchain.')
  return data
}

export async function inputs() {
  const dir=join(root,'target/harbor')
  const compiler=checked(await Bun.file(join(dir,'press.wasm')).slice(0,65537).bytes(),compiler_pin,65536)
  const text=checked(await Bun.file(join(dir,'town.json')).slice(0,16385).bytes(),town_pin,16384)
  const catalog=reading(new TextDecoder('utf-8',{fatal:true}).decode(text))
  return {compiler,catalog}
}

async function bundle(path:string,define:Record<string,string>) {
  const build=await Bun.build({entrypoints:[path],define,minify:true,target:'browser',format:'iife'})
  if (!build.success || build.outputs.length!==1) throw new Error('Could not bundle '+path)
  return build.outputs[0].text()
}

export async function harbor_page() {
  const {compiler,catalog}=await inputs()
  // Test the local handoff before replacing the previous HTML file. No finished
  // module is packaged. The offline compiler emits each one in the browser.
  const compile=prepare(new Uint8Array(compiler).buffer,'harbor')
  for (const i of [0,1,2]) harbor(compile(i))
  return page(catalog,compiler,new Uint8Array())
}

export function visitor_page(text:Uint8Array,program:Uint8Array,pin:string) {
  if (!text.length || !program.length || text.length>16384 || program.length>65536 ||
      new Bun.CryptoHasher('sha256').update(text).update(program).digest('hex')!==pin)
    throw new Error('Use the exact digest from the trusted local harbor build')
  const catalog=reading(new TextDecoder('utf-8',{fatal:true}).decode(text))
  harbor(new Uint8Array(program).buffer)
  return page(catalog,new Uint8Array(),program)
}

async function page(catalog:Town,compiler:Uint8Array,program:Uint8Array) {
  const worker=await bundle('scratch/harbor-worker.ts',{DAY:JSON.stringify(catalog.day),EDIT:String(!!compiler.length)})
  const main=await bundle('scratch/harbor.ts',{
    PRESS:JSON.stringify(Buffer.from(compiler).toString('base64')),
    VISIT:JSON.stringify(Buffer.from(program).toString('base64')),
    TOWN:JSON.stringify(catalog),
    SOURCE:JSON.stringify(worker),
  })
  let template=await Bun.file('scratch/harbor.html').text()
  if (program.length) {
    template=template.replace(/<section id="editor".*?<\/section>/s,'').replace(/<button id="edit".*?<\/button>/,'')
    if (template.includes('id="edit') || template.includes('id="build"')) throw new Error('Editor in visitor page')
  }
  const page=inline_cavern(template,main,'harbor')
  const license=await Bun.file(join(root,'LICENSE-MIT')).slice(0,4097).bytes()
  verify(license,'0048aeb112c9266740e87c9a7d889ff677084f0655c4fd09d2b56d2232dbbf42')
  const html=`${page}\n<!-- Local experiment · embedded Legion harbor compiler and generated worlds · MIT OR Apache-2.0\n${new TextDecoder().decode(license)}-->\n`
  if (new TextEncoder().encode(html).length>131072) throw new Error('Local harbor page exceeds 128 KiB')
  return html
}

export const test_digest='1f988162a9addcc3ffeae374ee0943984130e5bccffdbe1e08468c59a3bd6c89'
if (import.meta.main && Bun.argv[2]==='--test-visit' && Bun.argv.length===3) {
  const catalog=await Bun.file(join(root,'target/harbor/town.json')).slice(0,16385).bytes()
  const world=await Bun.file(join(root,'target/harbor/12/wasm/C.wasm')).slice(0,65537).bytes()
  await Bun.write('build/harbor-test.html',await visitor_page(catalog,world,test_digest))
} else if (import.meta.main && Bun.argv.length===3) {
  const digest=Bun.argv[2]
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error('Use the exact digest from the trusted local harbor build')
  const dir=join(root,'target/harbor/editions',digest)
  const catalog=await Bun.file(join(dir,'town.json')).slice(0,16385).bytes()
  const world=await Bun.file(join(dir,'visitor.wasm')).slice(0,65537).bytes()
  await Bun.write('build/harbor-visit.html',await visitor_page(catalog,world,Bun.argv[2]))
  console.log('Open build/harbor-visit.html · visit the local edition')
} else if (import.meta.main) {
  if (Bun.argv.length!==2) throw new Error('Use bun run harbor with zero or one digest')
  await Bun.write('build/harbor.html',await harbor_page())
  console.log('Open build/harbor.html · visit Brindle offline')
}
