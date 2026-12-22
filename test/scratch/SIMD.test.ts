import {
  describe,
  expect,
  test,
} from "bun:test"

import {
  execute,
  execute_simd,
} from '#/scratch/SIMD'

const harness = (mode: string, fn: () => number): void => {
  let max = 0,
      min = Number.MAX_VALUE,
      sum = 0

  const limit = 10

  for (let i = 0; i < limit; i++) {
    const time = fn()
    expect(Number.isFinite(time)).toBe(true)
    expect(time).toBeGreaterThanOrEqual(0)

    if (time > max) max = time
    if (time < min) min = time
    
    sum += time
  }

  const avg = sum / limit

  console.log(`${mode} -> Average: ${avg}`)
  console.log(`${mode} -> Max:     ${max}`)
  console.log(`${mode} -> Min:     ${min}`)
}

// Both paths currently use SIMD. Timings check the bindings, not a speedup.
describe('scratch', () => {
  test('both quaternion timing probes return elapsed milliseconds', () => {
    harness('Quaternion.from_axis_angle (ms)', execute)
    harness('scratch control (ms)', execute_simd)
  }, 30000)
})