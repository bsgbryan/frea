// The trusted compiler is embedded by the local builder. No inputs from the network.
import { prepare } from './press'
declare const COMPILER: string
let build: ReturnType<typeof prepare> | undefined
self.onmessage=(event:MessageEvent<number>)=>{
  build ??= prepare(Uint8Array.from(atob(COMPILER),c=>c.charCodeAt(0)).buffer)
  const result=build(event.data)
  postMessage(result,{transfer:[result]})
}
