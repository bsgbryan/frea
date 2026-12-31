// A window into Nell’s world · Mira (ChatGPT) for Bryan Maynard.
import { river } from './river'
import { ground, instance, pose, unpack, type View } from './window'

declare const EVENINGS: Record<string,string>
declare const PRESS: string
declare const WORLD: string
declare const BLUE_SCARF: boolean
declare const CAN_NARROW: boolean

function element<T extends HTMLElement>(id:string, kind:{new():T}) {
  const node = document.getElementById(id)
  if (!(node instanceof kind)) throw new Error(`Missing ${id}`)
  return node
}
const story = element('story',HTMLSelectElement), detail = element('detail',HTMLSelectElement)
const state = element('state',HTMLOutputElement), again = element('again',HTMLButtonElement)
const bridge = CAN_NARROW ? element('bridge',HTMLButtonElement) : undefined
const shutter = element('shutter',HTMLButtonElement)
const sound = element('sound',HTMLButtonElement)

function study(canvas: HTMLCanvasElement, c: CanvasRenderingContext2D, curtain: HTMLElement) {
  const art = river(c), {dot,line,box,polygon,navy,gold} = art
  const colors = ['#255354','#367061','#4b8462','#91a75d']
  let worker: Worker | undefined, url = '', timeout = 0, frame = 0, current: View | undefined
  let received = 0, turn = -1, pending = false, draws = 0, notes = 0, last_sound = 0, struck = 0
  let audio: AudioContext | undefined, volume: GainNode | undefined, muted = true
  let posture = .55, last_draw = 0
  const visible = () => !canvas.hidden && !document.hidden
  const publish = (message:string) => { if (state.value!==message) state.value=message }
  function describe() {
    if (!current) return
    if (bridge) bridge.disabled = pending || canvas.hidden || current.status!==2 || !current.wide
    publish(canvas.hidden ? 'View closed · the world is still running' :
      ['Evening at the cottage','Nell is on her way',CAN_NARROW ? 'At the bank · try narrowing the stream' : 'Waiting at the bank','Both feet planted'][current.status])
  }
  function play(note:number) {
    if (!audio || !volume || muted || audio.state!=='running' || !visible()) return
    const now = audio.currentTime
    for (let i=0;i<3;i++) {
      const oscillator = audio.createOscillator(), gain = audio.createGain()
      const bird = note===2, start = now+(bird ? i*.108 : 0), length = bird ? .129 : .59-i*.09
      const hz = (bird ? [1510,2020,1690] : [587,1176,1747])[i]
      oscillator.frequency.setValueAtTime(hz,start)
      oscillator.frequency.exponentialRampToValueAtTime(hz*(bird ? 1.29 : 1.014),start+.065)
      gain.gain.setValueAtTime(.0001,start)
      gain.gain.exponentialRampToValueAtTime((bird ? .042 : .09)/(1+i),start+.012)
      gain.gain.exponentialRampToValueAtTime(.0001,start+length)
      oscillator.connect(gain); gain.connect(volume)
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
      oscillator.start(start); oscillator.stop(start+length)
    }
    notes++
  }
  function silence() {
    volume?.disconnect()
    volume = undefined
    if (audio && !muted && visible()) {
      volume = audio.createGain()
      volume.connect(audio.destination)
    }
  }
  sound.onclick = async () => {
    try {
      muted = !muted
      if (!muted) {
        audio ??= new AudioContext()
        await audio.resume()
      }
      silence()
      sound.textContent = muted ? 'Sound off' : 'Sound on'
      sound.setAttribute('aria-pressed',String(!muted))
    } catch {
      muted = true
      sound.textContent = 'Audio unavailable'
      sound.disabled = true
      silence()
    }
  }

  function landmarks(simple:boolean, pulse:number) {
    // The tree and hollow are landmarks in both views, not destination markers.
    polygon('#332f3d',405,462,421,339,404,266,429,302,446,222,449,311,483,265,451,347,458,437,478,462)
    line({x:442,y:341},{x:531,y:273},9,'#332f3d')
    for (let i=0;i<(simple ? 5 : 42);i++) {
      const x = 430+Math.sin(i*7)*82, y = 220+Math.cos(i*11)*41
      dot(x,y,58-i*.8,colors[i%4],43-i*.46)
    }
    const song = last_sound===2 ? pulse : 0
    dot(519,272,16,navy,11); dot(521,273,12,'#f3aa72',8)
    dot(529,263,9,navy); dot(532,262,2,'#fff7cc')
    polygon(gold,536,262,549,265,536,266+song*6)
    polygon(navy,507,269,486,259,503,279)
    box(996,391,133,49,21,'#384057'); box(1020,376,78,45,18,'#566580')
    dot(1050,392,33,navy,11); dot(1050,392,27,'#60bfcb',7)
    polygon('#313850',1072,298,1138,253,1156,442,1114,441,1101,312,1049,312)
    line({x:1050,y:309},{x:1097,y:293},6,'#7e9a92')
    if (last_sound===1 && pulse) {
      dot(1050,390-70*Math.max(0,1-(1-pulse)*5),4,'#bcf8ff',pulse*7)
      dot(1050,392,6+23*(1-pulse),'#bdf5ee',2+pulse*3)
    }
    if (pulse) {
      c.save(); c.globalAlpha = pulse; c.strokeStyle = '#fff7b6'; c.lineWidth = 2
      for (let i=0;i<3;i++) {
        c.beginPath(); c.arc(song ? 545 : 1050,song ? 265 : 392,14+12*i+30*(1-pulse),song ? -.9 : 3.8,song ? .35 : 5.6); c.stroke()
      }
      c.restore()
    }
  }
  function draw(now:number) {
    frame = 0
    if (!current || !visible()) return
    const simple = detail.selectedIndex===1, body = pose(current,now-received)
    const pulse = Math.min(1,Math.max(0,1-(now-struck)/520))
    const desired = current.duration===13 ? .1 : current.duration===8 ? .95 : .55
    posture += (desired-posture)*Math.min(1,Math.max(0,now-last_draw)/110)
    last_draw = now
    c.lineCap = 'round'
    art.landscape({gap:current.wide ? 1.2 : .54,ground},false,0,0,simple)
    landmarks(simple,pulse)
    art.character(body,1,posture,BLUE_SCARF)
    draws++
    if (current.swing>=0 || pulse || Math.abs(posture-desired)>.005) request()
  }
  function request() {
    if (visible() && !frame && current) frame=requestAnimationFrame(draw)
  }
  function stop() {
    worker?.terminate(); worker=undefined
    if (url) URL.revokeObjectURL(url)
    url=''
    clearTimeout(timeout); cancelAnimationFrame(frame); frame=0
    current=undefined; pending=false
        if (bridge) bridge.disabled=true
    silence()
  }
  function fail() {
    stop()
    c.clearRect(0,0,canvas.width,canvas.height)
    publish('Evening unavailable · check worker and WebAssembly support, then restart.')
  }
  let printed: ArrayBuffer | undefined
  function start() {
    if (PRESS && !printed) return
    stop()
    turn=-1; notes=draws=last_sound=0; struck=-1000; posture=.55
    c.clearRect(0,0,canvas.width,canvas.height)
    publish('Opening the evening…')
    try {
      const encoded = EVENINGS[story.value]
      if (typeof encoded!=='string') throw new Error('Missing world')
      const bytes = printed ? new Uint8Array(printed.slice(0)) : Uint8Array.from(atob(encoded),letter=>letter.charCodeAt(0))
      url=URL.createObjectURL(new Blob([WORLD],{type:'text/javascript'}))
      const owner = new Worker(url)
      worker=owner
      owner.onerror=owner.onmessageerror=()=>{ if (owner===worker) fail() }
      owner.onmessage=(message: MessageEvent<bigint>)=>{
        if (worker!==owner) return
        try {
          const view=unpack(message.data)
          if (turn===-1) { clearTimeout(timeout); URL.revokeObjectURL(url); url='' }
          turn++; current=view; received=performance.now()
          if (!view.wide) pending=false
          if (view.sound && visible()) {
            struck=received; last_sound=view.sound
            play(view.sound)
          }
          describe(); request()
          owner.postMessage('next')
        } catch { fail() }
      }
      timeout=window.setTimeout(()=>{ if (owner===worker && turn<0) fail() },5000)
      owner.postMessage(bytes.buffer,[bytes.buffer])
    } catch { fail() }
  }
  if (bridge) bridge.onclick=()=>{
    if (!bridge.disabled && worker) {
      pending=bridge.disabled=true
      worker.postMessage('narrow')
    }
  }
  function visibility() {
    silence(); last_sound=0; struck=-1000
    cancelAnimationFrame(frame); frame=0
    describe(); request()
  }
  shutter.onclick=()=>{
    canvas.hidden=!canvas.hidden; curtain.hidden=!canvas.hidden
    shutter.textContent=canvas.hidden ? 'Open view' : 'Close view'
    visibility()
  }
  story.onchange=again.onclick=start
  detail.onchange=request
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',()=>{stop(); void audio?.close(); audio=undefined; muted=true; sound.textContent='Sound off'; sound.setAttribute('aria-pressed','false')})
  window.addEventListener('pageshow',event=>{if(event.persisted) start()})
  // Snapshot for the focused automation; only completed public observations.
  Object.defineProperty(canvas,'evening',{get:()=>structuredClone({turn,current,draws,notes})})
  if (PRESS) {
    const input=element('limit',HTMLInputElement), proof=element('proof',HTMLOutputElement)
    const cancel=element('cancel',HTMLButtonElement), build=element('print',HTMLButtonElement)
    let compiler: Worker | undefined, timer=0, source='', count=0
    let accepted=-1, duration=0
    again.disabled=true
    function release(message:string) {
      clearTimeout(timer)
      compiler?.terminate()
      compiler=undefined
      if (source) URL.revokeObjectURL(source)
      source=''
      cancel.disabled=true
      proof.value=message
    }
    function request_build() {
      const limit=input.valueAsNumber
      if (!cancel.disabled) release('Superseded')
      if (!Number.isInteger(limit) || limit<0 || limit>641) {
        proof.value='Use a whole number from 0 to 641.'
        return
      }
      const began=performance.now()
      proof.value='Building…'
      cancel.disabled=false
      try {
        if (!compiler) {
          source=URL.createObjectURL(new Blob([PRESS],{type:'text/javascript'}))
          compiler=new Worker(source)
        }
        const owner=compiler
        function reject() {
          if (compiler===owner) release('Build failed. Try again.')
        }
        owner.onerror=owner.onmessageerror=reject
        owner.onmessage=(event:MessageEvent<ArrayBuffer>)=>{
          if (compiler!==owner || cancel.disabled) return
          try {
            const bytes=event.data
            // Only the pinned worker can publish. Validate before replacing
            // the previous edition, even when the old world is out of view.
            const candidate=instance(bytes)
            unpack(candidate.reset())
            clearTimeout(timer)
            cancel.disabled=true
            again.disabled=false
            printed=bytes
            accepted=limit
            count++
            duration=performance.now()-began
            proof.value=limit+' · '+bytes.byteLength+' B · '+duration.toFixed(1)+' ms'
            start()
          } catch { reject() }
        }
        timer=window.setTimeout(reject,5000)
        owner.postMessage(limit)
      } catch { release('No compiler worker. Try again.') }
    }
    cancel.onclick=()=>release('Canceled')
    input.oninput=()=>{ if (!cancel.disabled) release('Edited') }
    build.onclick=request_build
    window.addEventListener('pagehide',()=>release('Compiler closed'))
    window.addEventListener('pageshow',event=>{ if (event.persisted && !printed) request_build() })
    Object.defineProperty(canvas,'edition',{get:()=>({accepted,count,duration,bytes:printed?.slice(0)})})
    request_build()
  } else start()
}
const canvas=document.querySelector('canvas'), curtain=document.querySelector('aside')
const context=canvas?.getContext('2d')
if (canvas && context && curtain) study(canvas,context,curtain)
else state.value='Enable 2D canvas and reload.'
