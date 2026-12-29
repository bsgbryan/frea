import { expect, test } from 'bun:test'

test('the cavern reuses the family shader without the browser harness', async () => {
  const result = await Bun.build({ entrypoints: ['scratch/cavern.ts'], target: 'browser', format: 'iife', loader: { '.wgsl': 'text' } })
  expect(result.success).toBe(true)
  expect(result.outputs).toHaveLength(1)
  const bundled = await result.outputs[0].text()
  for (const name of ['build_family', 'mineral', 'grotto', 'ember']) expect(bundled).toContain(`fn ${name}(`)
  expect(bundled).not.toMatch(/WebAssembly|fetch\(|resolveQuerySet|cavern_checks/)
  expect(result.outputs[0].size).toBeLessThan(49152)
})

test('the offline gallery selects the shared cutter without the test harness', async () => {
  const result = await Bun.build({ entrypoints: ['scratch/gallery.ts'], target: 'browser', format: 'iife', loader: { '.wgsl': 'text' } })
  expect(result.success).toBe(true)
  expect(result.outputs).toHaveLength(1)
  const bundled = await result.outputs[0].text()
  expect(bundled).toContain('fn build_family(')
  expect(bundled).toContain('fn edge_point(')
  expect(bundled).not.toMatch(/WebAssembly|fetch\(|resolveQuerySet|gallery_checks/)
  expect(result.outputs[0].size).toBeLessThan(32768)
})

test('the offline crystal selects its own shader without the village or a network dependency', async () => {
  const result = await Bun.build({ entrypoints: ['scratch/crystal.ts'], target: 'browser', format: 'iife', loader: { '.wgsl': 'text' } })
  expect(result.success).toBe(true)
  expect(result.outputs).toHaveLength(1)
  const bundled = await result.outputs[0].text()
  expect(bundled).toContain('fn cut(')
  expect(bundled).toContain('Invalid ruby population')
  for (const name of ['ruby', 'field', 'extract', 'trace', 'bounds', 'center', 'ring']) expect(bundled).toContain(`fn ${name}(`)
  expect(bundled).not.toMatch(/WebAssembly|fetch\(|TiltShift|frustumPlanes|timestamp-query|resolveQuerySet/)
  expect(result.outputs[0].size).toBeLessThan(32768)
})
