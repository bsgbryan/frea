// Frea's public window into the Brindle study · Mira (ChatGPT).
// One batch contains exactly twelve public occupations in portrait order.
export type Town = {
  people: {name:string,jobs:string[]}[]
  places: {name:string,details:string[]}[]
  day: number[]
}

export function reading(data:string):Town {
  const s=JSON.parse(data)
  const phrase=(v:string)=>typeof v==='string' && !!v.trim() && v.length<=90
  const labels=(a:string[],n:number)=>Array.isArray(a) && a.length===n && a.every(phrase)
  if (!s || !Array.isArray(s.people) || s.people.length!==12 ||
      !Array.isArray(s.places) || s.places.length!==5 ||
      !Array.isArray(s.day) || s.day.length!==10)
    throw new Error('Invalid harbor edition')
  for (const p of s.people)
    if (!p || !phrase(p.name) || !labels(p.jobs,3)) throw new Error('Invalid portrait')
  for (const [i,p] of s.places.entries())
    if (!p || !phrase(p.name) || !labels(p.details,i===3 ? 3 : 4)) throw new Error('Invalid district')
  for (const cue of s.day)
    if (!Number.isInteger(cue) || cue<0 || cue>31) throw new Error('Invalid signal')
  return {people:s.people,places:s.places,day:s.day}
}

export function unpack(batch:bigint) {
  if (typeof batch!=='bigint' || batch<0n || batch>=1n<<60n) throw new Error('Invalid harbor snapshot')
  const actors:{id:number,place:number,job:number}[]=[]
  for (let id=0; id<12; id++,batch>>=5n) {
    const place=Number(batch&7n), job=Number(batch>>3n&3n)
    if (place>=5 || job>=3) throw new Error('Invalid harbor occupation')
    actors.push({id,place,job})
  }
  return actors
}
export type Actors=ReturnType<typeof unpack>

export function harbor(bytes:ArrayBuffer) {
  if (!(bytes instanceof ArrayBuffer) || !bytes.byteLength || bytes.byteLength>65536)
    throw new Error('Invalid harbor size')
  const module=new WebAssembly.Module(bytes)
  if (WebAssembly.Module.imports(module).length ||
      WebAssembly.Module.exports(module).map(e=>e.name).sort().join()!=='memory,reset,signals,snapshot,step,view')
    throw new Error('Unexpected harbor interface')
  const {memory,reset,step,signals,snapshot,view}=new WebAssembly.Instance(module).exports
  if (!(memory instanceof WebAssembly.Memory) || typeof reset!=='function' || typeof step!=='function' ||
      typeof signals!=='function' || typeof snapshot!=='function' || typeof view!=='function' ||
      reset()!==0 || signals()!==0)
    throw new Error('Harbor refused to start')
  unpack(snapshot())
  return {memory,reset,step,signals,snapshot,view}
}
