// Local view of the Legion evening experiment. No game decisions or borrowed Wasm views.
import { solve } from './leg'

export function unpack(value: bigint) {
  if (typeof value!=='bigint' || value<0n || value>=1n<<47n) throw new Error('Invalid evening word')
  const field = (shift: number,mask: number) => Number(value>>BigInt(shift))&mask
  const feet = [field(0,1023),field(10,1023)]
  const end = field(20,1023), swing = field(30,3)-1, remaining = field(32,15), duration = field(36,15)
  const wide = !!field(40,1), sound = field(41,3), status = field(43,3), landed = field(45,3)-1
  if (feet.some(x=>x>640) || end>640 || sound>2 || swing>1 || landed>1 ||
      (status===1 ? swing<0 || ![8,13].includes(duration) || !remaining || remaining>duration : swing!==-1 || !!(end || remaining || duration)))
    throw new Error('Invalid evening observation')
  return {feet,end,swing,remaining,duration,wide,sound,status,landed}
}
export type View = ReturnType<typeof unpack>

export function instance(bytes: ArrayBuffer) {
  if (!(bytes instanceof ArrayBuffer) || !bytes.byteLength || bytes.byteLength>16384) throw new Error('Invalid evening size')
  const module = new WebAssembly.Module(bytes)
  const names = WebAssembly.Module.exports(module).map(e=>e.name).sort().join()
  if (WebAssembly.Module.imports(module).length || names!=='advance,memory,reset,version,view')
    throw new Error('Unexpected evening interface')
  const {advance,view,reset,version,memory} = new WebAssembly.Instance(module).exports
  if (!(memory instanceof WebAssembly.Memory) || typeof version!=='function' || typeof advance!=='function' ||
      typeof view!=='function' || typeof reset!=='function' || version()!==1 || view()!==-1n)
    throw new Error('Unsupported evening version')
  return {advance,view,reset}
}

export const position = (x: number) => (x-320)/100
export const ground = (x: number) => x>0 ? .2 : 0
const ease = (t: number) => {
  const u = Math.max(0,Math.min(t,1))
  return u*u*(3-2*u)
}
// Move only inside the committed swing, never across a future landing. Lift
// before crossing the lip; only descend once clear of the elevated bank.
export function pose(view: View, elapsed: number) {
  const {feet,swing,remaining,duration,end} = view
  const phase = duration ? (duration-remaining+Math.min(1,Math.max(0,elapsed/50)))/duration : 0
  const targets = feet.map((foot,i)=>{
    const x = position(foot), y = ground(x)
    if (i!==swing) return {x,y}
    const to = position(end), finish = ground(to), peak = Math.max(y,finish)+.3
    return {x:x+(to-x)*ease((phase-.2)/.6),y:y+(peak-y)*ease(phase/.2)+(finish-peak)*ease((phase-.8)/.2)}
  })
  const x = (targets[0].x+targets[1].x)/2
  const hip = {x,y:1.48+.15*ease((x+.45)/.9)+.05*4*phase*(1-phase)}
  return {hip,legs:targets.map(p=>solve(hip,p)),swing,phase}
}
