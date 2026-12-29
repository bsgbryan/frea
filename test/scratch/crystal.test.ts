import { expect, test } from 'bun:test'

test('the offline crystal selects its own shader without the village or a network dependency', async () => {
  const result = await Bun.build({ entrypoints: ['scratch/crystal.ts'], target: 'browser', format: 'iife', loader: { '.wgsl': 'text' } })
  expect(result.success).toBe(true)
  expect(result.outputs).toHaveLength(1)
  const bundled = await result.outputs[0].text()
  expect(bundled).toContain('fn cut(')
  expect(bundled).toContain('fn ruby(')
  expect(bundled).not.toMatch(/WebAssembly|fetch\(|TiltShift|frustumPlanes/)
  expect(result.outputs[0].size).toBeLessThan(32768)
})
