import { expect, test } from 'bun:test'
import { inline_cavern } from '../../bin/cavern'

test('standalone cavern rejects missing, duplicate and unsafe script inputs', async () => {
  const page = await Bun.file('scratch/cavern.html').text()
  for (const [html, script] of [['', 'ok'], [page + page, 'ok'], [page, ''], [page, '</ScRiPt>']])
    expect(() => inline_cavern(html, script)).toThrow('Invalid standalone cavern input')
})

test('the cavern reuses the family shader without the browser harness', async () => {
  const result = await Bun.build({ entrypoints: ['scratch/cavern.ts'], minify: true, target: 'browser', format: 'iife', loader: { '.wgsl': 'text' } })
  expect(result.success).toBe(true)
  expect(result.outputs).toHaveLength(1)
  const bundled = await result.outputs[0].text()
  for (const name of ['build_family', 'mineral', 'grotto', 'ember', 'overlook', 'choose', 'resident', 'reconstruct']) expect(bundled).toContain(`fn ${name}(`)
  expect(bundled).not.toMatch(/WebAssembly|fetch\(|resolveQuerySet|cavern_checks/)
  expect(result.outputs[0].size).toBeLessThan(49152)
  const page = inline_cavern(await Bun.file('scratch/cavern.html').text(), bundled)
  expect(page).toContain(bundled)
  expect(page).not.toMatch(/<script[^>]*\bsrc=/i)
  expect(new TextEncoder().encode(page).length).toBeLessThan(53248)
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
