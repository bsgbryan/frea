// Use separate instances of this worker for code generation and for playback.
// Neither receives edits to detail, audio, the camera or the tin vane.
import { prepare } from './press'
import { harbor } from './harbor-view'

declare const DAY:number[], EDIT:boolean
let compiler: ReturnType<typeof prepare> | undefined
let world: ReturnType<typeof harbor> | undefined
let next=0
self.onmessage=(message:MessageEvent<ArrayBuffer|number|string>)=>{
  const data=message.data
  if (EDIT && !compiler && !world && typeof data==='string') {
    compiler=prepare(Uint8Array.from(atob(data),x=>x.charCodeAt(0)).buffer,'harbor')
  } else if (EDIT && compiler && typeof data==='number') {
    const bytes=compiler(data)
    postMessage(bytes,{transfer:[bytes]})
  } else if (!compiler && !world && data instanceof ArrayBuffer) {
    world=harbor(data)
    postMessage([0,0,world.snapshot()])
  } else if (world && data===next+1 && next<DAY.length) {
    const signals=world.step(DAY[next++])
    if (signals!==world.signals()) throw new Error('Partial turn')
    postMessage([next,signals,world.snapshot()])
  } else throw new Error('Invalid harbor request')
}
