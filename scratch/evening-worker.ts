// One worker owns one instance. At most one unacknowledged observation;
// delay pacing rather than losing a contact, accepting a duplicate edit or replaying hidden time.
import { instance } from './window'

declare const CAN_NARROW: boolean
let world: ReturnType<typeof instance> | undefined
let waiting = false, narrow = false, scheduled = false, due = 0
function publish(word: bigint) {
  if (typeof word!=='bigint' || word<0n) throw new Error('Evening rejected a turn')
  waiting = true
  postMessage(word)
}
function turn() {
  scheduled = false
  if (!world || waiting) throw new Error('Broken evening sequence')
  const word = world.advance(narrow ? 1 : 0)
  narrow = false
  due = Math.max(performance.now(),due+50)
  publish(word)
}
self.onmessage = (message: MessageEvent<ArrayBuffer | string>) => {
  if (message.data instanceof ArrayBuffer && !world) {
    world = instance(message.data)
    due = performance.now()+50
    publish(world.reset())
  } else if (message.data==='next' && waiting && !scheduled) {
    waiting = false
    scheduled = true
    setTimeout(turn,Math.max(0,due-performance.now()))
  } else if (CAN_NARROW && message.data==='narrow' && world && !narrow) narrow = true
  else throw new Error('Invalid evening command')
}
