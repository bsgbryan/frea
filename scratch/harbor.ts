// The last fruit boat · a local visitor and author study by Mira (ChatGPT).
import { scene, coats } from './brindle'
import { harbor, unpack, type Actors, type Town } from './harbor-view'

declare const PRESS:string, VISIT:string, SOURCE:string, TOWN:Town
function element<T extends HTMLElement>(id:string,kind:{new():T}) {
  const node=document.getElementById(id)
  if (!(node instanceof kind)) throw new Error('Missing '+id)
  return node
}
const button=(id:string)=>element(id,HTMLButtonElement)
const canvas=document.querySelector('canvas'), context=canvas?.getContext('2d')
const forecast=element('signal',HTMLOutputElement)
const proof=VISIT ? document.createElement('output') : element('proof',HTMLOutputElement)
const clock=element('time',HTMLElement), beats=element('beats',HTMLElement)
const vane=button('vane'), sound=button('sound'), shutter=button('shutter'), detail=button('detail')
const selector=VISIT ? document.createElement('select') : element('edition',HTMLSelectElement)
const cancel=VISIT ? document.createElement('button') : button('cancel')
const edit=VISIT ? document.createElement('button') : button('edit')
const again=button('again'), cast=element('cast',HTMLElement)
const editor=VISIT ? document.createElement('section') : element('editor',HTMLElement)
const visitor=element('visitor',HTMLElement)

function visit(canvas:HTMLCanvasElement,c:CanvasRenderingContext2D) {
  const paint=scene(c,TOWN)
  let turn=-1, places=0, highlight=-1, signals=0, actors:Actors=[]
  let copper=false, fine=true, frame=0, last=0, notes=0, draws=0, sounds=false
  let audio:AudioContext | undefined, volume:GainNode | undefined
  let working:Worker | undefined, compiler:Worker | undefined
  let build_timer=0, timeout=0, pace=0, source=''
  let generation=0, active=-1, count=0, started=0, latency=0, arrival=0
  let first_draw=0, first_event=0, edited=0
  let bytes:ArrayBuffer | undefined
  const history:{signals:number,people:string}[]=[]
  const visible=()=>!canvas.hidden && !document.hidden
  const events=['The sky clears','A signal flashes','The kite rises','The bell rings','A black sky']
  const hint=element('hint',HTMLElement)
  function silent() {
    volume?.disconnect()
    volume=undefined
    if (sounds && audio && visible()) {
      volume=audio.createGain()
      volume.connect(audio.destination)
    }
  }
  function bell() {
    if (!audio || !volume || !visible() || audio.state!=='running') return
    const start=audio.currentTime
    for (const hz of [389,1018,1687]) {
      const tone=audio.createOscillator(), gain=audio.createGain()
      tone.frequency.value=hz
      gain.gain.setValueAtTime(.0001,start)
      gain.gain.exponentialRampToValueAtTime(.055*389/hz,start+.01)
      gain.gain.exponentialRampToValueAtTime(.0001,start+1.5)
      tone.connect(gain); gain.connect(volume)
      tone.onended=()=>{tone.disconnect(); gain.disconnect()}
      tone.start(start); tone.stop(start+1.52)
    }
    notes++
  }
  sound.onclick=async()=>{
    sounds=!sounds
    try {
      if (sounds) {
        audio ??= new AudioContext()
        await audio.resume()
      }
      silent()
      sound.textContent=sounds?'Sound on':'Sound off'
      sound.setAttribute('aria-pressed',String(sounds))
    } catch {
      sounds=false; silent()
      sound.textContent='Audio unavailable'; sound.disabled=true
    }
  }
  function draw(now:number) {
    frame=0
    if (!visible() || turn<0) return
    if (!last || now-last>=40) {
      last=now
      paint(places,actors,signals,now/1000,copper,fine,highlight)
      draws++
      if (!first_draw) first_draw=performance.now()-started
      if (signals && !first_event) first_event=performance.now()-started
      if (active===2 && places===0 && turn===5 && !edited) edited=performance.now()-started
    }
    frame=requestAnimationFrame(draw)
  }
  function redraw() {
    last=0
    if (!frame && visible()) frame=requestAnimationFrame(draw)
  }
  function update() {
    const district=TOWN.places[places]
    if (!visible()) {
      cast.replaceChildren()
      forecast.value='View closed'
      clock.textContent=''
      return
    }
    const rows=actors.filter(a=>a.place===places).map(a=>{
      const item=document.createElement('div'), dot=document.createElement('i'), who=document.createElement('b')
      const p=TOWN.people[a.id]
      dot.style.backgroundColor=coats[a.id]
      who.textContent=p.name
      item.className='person'; item.append(dot,who,p.jobs[a.job])
      return item
    })
    cast.replaceChildren(...rows)
    const event=events.filter((_,i)=>signals&(1<<i)).join(' · ')
    forecast.value=event || (turn<=0?'Before the tide':'All quiet')
    clock.textContent=turn===10?'Day’s end':'Beat '+Math.max(0,turn)+' / 10'
    for (const [i,dot] of Array.from(beats.children).entries()) dot.classList.toggle('on',i<turn)
    canvas.setAttribute('aria-label',district.name+' · '+forecast.value)
    redraw()
  }
  for (let i=0;i<TOWN.day.length;i++) beats.append(document.createElement('i'))
  const tabs=TOWN.places.map((p,i)=>{
    const tab=document.createElement('button')
    tab.textContent=p.name; tab.dataset.index='0'+(i+1)
    tab.onclick=()=>{ desk(false); choose(i) }
    element('places',HTMLElement).append(tab)
    return tab
  })
  function choose(i:number) {
    places=i; highlight=-1
    tabs.forEach((tab,j)=>tab.setAttribute('aria-pressed',String(i===j)))
    element('where',HTMLElement).textContent=TOWN.places[i].name
    vane.hidden=i!==0
    const list=element('details',HTMLElement)
    const items=TOWN.places[i].details.map((d,j)=>{
      const b=document.createElement('button')
      b.textContent=d
      b.setAttribute('aria-pressed','false')
      b.onclick=()=>{
        highlight=highlight===j?-1:j
        items.forEach((item,k)=>item.setAttribute('aria-pressed',String(k===highlight)))
        redraw()
      }
      return b
    })
    list.replaceChildren(...items)
    update()
  }
  vane.onclick=()=>{
    copper=!copper
    vane.textContent=copper?'Silver vane':'Copper vane'
    redraw()
  }
  function visibility() {
    silent()
    cancelAnimationFrame(frame); frame=0
    beats.hidden=!visible()
    update()
  }
  shutter.onclick=()=>{
    canvas.hidden=!canvas.hidden
    element('closed',HTMLElement).hidden=!canvas.hidden
    shutter.textContent=canvas.hidden?'Open view':'Close view'
    visibility()
  }
  document.addEventListener('visibilitychange',visibility)
  detail.onclick=()=>{
    fine=!fine
    detail.textContent=fine?'Less detail':'Full detail'
    detail.setAttribute('aria-pressed',String(!fine))
    redraw()
  }

  function start_worker() {
    if (!source) source=URL.createObjectURL(new Blob([SOURCE],{type:'text/javascript'}))
    return new Worker(source)
  }
  function stop() {
    clearTimeout(timeout); clearTimeout(pace)
    working?.terminate(); working=undefined
    silent(); cancelAnimationFrame(frame); frame=0
  }
  function unavailable() {
    stop()
    turn=-1
    cast.replaceChildren()
    c.clearRect(0,0,canvas.width,canvas.height)
    forecast.value='Could not play. Check workers and Wasm, then replay.'
  }
  function play(began=performance.now()) {
    if (!bytes) return
    stop()
    turn=-1; signals=notes=draws=0; history.length=0; actors=[]
    first_draw=first_event=arrival=edited=0
    started=began; generation++
    forecast.value='Opening…'
    try {
      const worker=start_worker()
      working=worker
      const fail=()=>{ if (working===worker) unavailable() }
      worker.onerror=worker.onmessageerror=fail
      worker.onmessage=(event:MessageEvent<[number,number,bigint]>)=>{
        if (working!==worker) return
        try {
          const v=event.data
          if (!Array.isArray(v) || v.length!==3 || v[0]!==turn+1 || !Number.isInteger(v[1]) ||
              v[1]<0 || v[1]>31) throw new Error('Turn order')
          const next=unpack(v[2])
          clearTimeout(timeout)
          if (!v[0]) arrival=performance.now()-started
          turn=v[0]; signals=v[1]; actors=next
          history.push({signals,people:v[2].toString()})
          if (signals&8) bell()
          update()
          if (turn<TOWN.day.length) {
            // Single outstanding request. Hidden views retain every turn.
            pace=window.setTimeout(()=>{
              if (working!==worker) return
              timeout=window.setTimeout(fail,5000)
              worker.postMessage(turn+1)
            },turn?1700:800)
          } else {
            worker.terminate()
            working=undefined
          }
        } catch { fail() }
      }
      timeout=window.setTimeout(fail,5000)
      const copy=bytes.slice(0)
      worker.postMessage(copy,[copy])
    } catch { unavailable() }
  }
  function release(message:string) {
    clearTimeout(build_timer)
    compiler?.terminate()
    compiler=undefined
    cancel.disabled=true
    proof.value=message
  }
  function build() {
    if (!cancel.disabled) release('Replaced')
    const selected=selector.selectedIndex
    if (selected<0 || selected>2) {
      proof.value='This change needs a new Legion build.'
      return
    }
    const began=performance.now()
    proof.value='Building locally…'
    cancel.disabled=false
    try {
      if (!compiler) {
        compiler=start_worker()
        compiler.postMessage(PRESS)
      }
      const owner=compiler
      const fail=()=>{
        if (compiler===owner) release('Build failed. Check worker support and try again.')
      }
      owner.onerror=owner.onmessageerror=fail
      owner.onmessage=(event:MessageEvent<ArrayBuffer>)=>{
        if (compiler!==owner || cancel.disabled) return
        try {
          const candidate=event.data
          harbor(candidate)
          clearTimeout(build_timer)
          latency=performance.now()-began
          cancel.disabled=true
          let difference=''
          if (bytes) {
            const old=new Uint8Array(bytes)
            const change=new Uint8Array(candidate).findIndex((x,i)=>x!==old[i])
            difference=change===-1?' · same bytes':' · change at byte '+change
          }
          bytes=candidate; active=selected
          count++
          proof.value=bytes.byteLength+' B · '+latency.toFixed(1)+' ms'+difference
          again.disabled=false
          play(began)
        } catch { fail() }
      }
      build_timer=window.setTimeout(fail,5000)
      owner.postMessage(selected)
    } catch { release('Compiler worker unavailable. Retry locally.') }
  }
  function desk(open:boolean) {
    visitor.hidden=open; editor.hidden=!open
    edit.textContent=open?'Return to town':'Edit reading'
    edit.setAttribute('aria-pressed',String(open))
    hint.textContent=open?'Only these readings compile here. Undo restores the original morning.':
      'Follow Teo to South Quay when the bell rings. Select a detail to find it.'
  }
  function explain() {
    if (!cancel.disabled) release('Edited')
    element('choice',HTMLElement).textContent=selector.selectedOptions[0]?.dataset.hint ?? 'Choose a reading.'
  }
  again.onclick=()=>play()
  choose(0)
  if (VISIT) {
    bytes=Uint8Array.from(atob(VISIT),x=>x.charCodeAt(0)).buffer
    harbor(bytes)
    play()
  } else {
    again.disabled=true
    edit.onclick=()=>desk(editor.hidden)
    button('build').onclick=build
    cancel.onclick=()=>release('Canceled. Previous reading retained.')
    selector.onchange=explain
    button('undo').onclick=()=>{ selector.selectedIndex=0; explain(); build() }
    explain()
    build()
    Object.defineProperty(canvas,'edition',{get:()=>({active,count,latency,bytes:bytes?.slice(0)})})
  }
  // All observations visible here are public, including the replay history.
  Object.defineProperty(canvas,'harbor',{get:()=>({generation,turn,notes,draws,places,copper,
    arrival,first_draw,first_event,edited,history:structuredClone(history)})})
  window.addEventListener('pagehide',()=>{
    stop(); release('Closed')
    if (source) URL.revokeObjectURL(source)
    source=''
    void audio?.close(); audio=undefined; sounds=false
    sound.textContent='Sound off'; sound.setAttribute('aria-pressed','false')
  })
  window.addEventListener('pageshow',e=>{ if (e.persisted) bytes ? play() : build() })
}
if (canvas && context) visit(canvas,context)
else forecast.value='Enable 2D canvas and reload.'
