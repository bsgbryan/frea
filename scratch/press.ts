// Local browser compiler boundary by Mira (ChatGPT) for Bryan Maynard.
export function prepare(bytes:ArrayBuffer) {
  if (!(bytes instanceof ArrayBuffer) || !bytes.byteLength || bytes.byteLength>16384)
    throw new Error('Unexpected compiler size')
  const module=new WebAssembly.Module(bytes)
  if (WebAssembly.Module.imports(module).length ||
      WebAssembly.Module.exports(module).map(e=>e.name).sort().join()!=='compile,memory')
    throw new Error('Unexpected compiler interface')
  const {compile,memory}=new WebAssembly.Instance(module).exports
  if (typeof compile!=='function' || !(memory instanceof WebAssembly.Memory))
    throw new Error('Missing compiler')
  const capacity=memory.buffer.byteLength
  return (limit:number)=>{
    if (!Number.isInteger(limit) || limit<0 || limit>641) throw new Error('Use a whole number from 0 to 641')
    const pair=compile(limit)
    if (typeof pair!=='bigint' || pair<=0n) throw new Error('Compiler rejected the selection')
    const start=Number(pair>>32n), length=Number(pair&0xffffffffn)
    const buffer=memory.buffer
    if (buffer.byteLength!==capacity || !length || length>4096 || start+length>capacity)
      throw new Error('Invalid compiler output range')
    // Copy immediately, before the next compilation reuses the same storage.
    return buffer.slice(start,start+length)
  }
}
