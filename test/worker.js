// Phase 29's bounded verification export, not the production simulation API.
self.onmessage = async ({ data: { flags, save } }) => {
  try {
    if (save && save.byteLength !== 64) throw new Error('checkpoint length')
    const module = await WebAssembly.compileStreaming(fetch('full.wasm'))
    if (WebAssembly.Module.imports(module).length) throw new Error('unexpected Wasm imports')
    const { ferry } = new WebAssembly.Instance(module).exports
    const checkpoint = new DataView(save ?? new ArrayBuffer(64))
    const words = Array.from({ length: 8 }, (_, i) => checkpoint.getBigUint64(i * 8, true))
    const records = (save ? [11, 12, 13] : [11]).map(tick => {
      const header = flags | (1 << 8) | (tick << 16) | (Number(Boolean(save)) << 24)
      const output = new DataView(new ArrayBuffer(72))
      for (let i = 0; i < 9; i++) output.setBigUint64(i * 8, ferry(header, i, ...words), true)
      return output.buffer
    })
    self.postMessage(records, records)
  } catch (error) {
    self.postMessage(error.message === 'checkpoint length' ? error.message : 'worker execution')
  }
}
