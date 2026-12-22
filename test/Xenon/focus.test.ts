import { expect, test } from 'bun:test'
import { focus_band } from '@/Xenon/focus'

const captain = { x: .5, y: .5, half_width: .04, half_height: .09 }

test('the tilted strip encloses all four corners as the captain crosses the frame', () => {
  const params = new Float32Array(4)
  for (let i = 0; i <= 1000; i++) {
    const x = i / 1000, y = 1 - x
    expect(focus_band({ ...captain, x, y }, params)).toBe(true)
    const [intercept, slope, radius, feather] = params
    expect(slope).toBeLessThan(0)
    expect(feather).toBeGreaterThan(0)
    for (const dx of [-.04, .04])
      for (const dy of [-.09, .09])
        expect(Math.abs(y + dy - intercept - slope * (x + dx))).toBeLessThan(radius)
  }
})

test('missing, offscreen or malformed subjects select the unfiltered path', () => {
  const params = new Float32Array(4)
  expect(focus_band(null, params)).toBe(false)
  for (const key of Object.keys(captain))
    for (const invalid of [NaN, Infinity, -.01, 1.01])
      expect(focus_band({ ...captain, [key]: invalid }, params)).toBe(false)
  expect(focus_band(captain, params)).toBe(true)
})
