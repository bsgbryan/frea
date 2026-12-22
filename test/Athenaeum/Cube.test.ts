import Cube, { corners } from "@/Athenaeum/meshes/Cube"
import {
  describe,
  expect,
  it,
} from "bun:test"

// describe('vertex', () => {
//   it('properly computes the first vertex for a back face (facing the camera; winding is clockwise)', () => {
//     const origin = { x:  0, y: 0, z:  0 }
//     const extent = { x:  1, y: 1, z:  1 }
//     const offset = { x: -1, y: 1, z: -1 }

//     const result = vertex({origin, extent}, offset)

//     expect(result).toEqual(new Float32Array([-.5, .5, -.5]))
//   })

//   it('properly computes the second vertex for a back face (facing the camera; winding is clockwise)', () => {
//     const origin = { x: 0, y: 0, z:  0 }
//     const extent = { x: 1, y: 1, z:  1 }
//     const offset = { x: 1, y: 1, z: -1 }

//     const result = vertex({origin, extent}, offset)

//     expect(result).toEqual(new Float32Array([.5, .5, -.5]))
//   })

//   it('properly computes the third vertex for a back face (facing the camera; winding is clockwise)', () => {
//     const origin = { x:  0, y:  0, z:  0 }
//     const extent = { x:  1, y:  1, z:  1 }
//     const offset = { x: -1, y: -1, z: -1 }

//     const result = vertex({origin, extent}, offset)

//     expect(result).toEqual(new Float32Array([-.5, -.5, -.5]))
//   })
// })

// describe('triangle', () => {
//   it('outputs the correct vertices got form a triangle; for a clockwise winding order', () => {
//     const origin = { x: 0, y: 0, z: 0 }
//     const extent = { x: 1, y: 1, z: 1 }

//     const result = triangle({origin, extent})

//     expect(result).toEqual(
//       new Float32Array([
//         -.5,  .5, -.5,
//     		 .5,  .5, -.5,
//     		-.5, -.5, -.5,
//       ])
//     )
//   })

//   it('does stuff', () => {
//     const origin = { x: 0, y: 0, z: 0 }
//     const extent = { x: 1, y: 1, z: 1 }

//     const result = triangle({origin, extent})

//     expect(result).toEqual(
//       new Float32Array([
//          .5,  .5, -.5,
//     		 .5, -.5, -.5,
//     		-.5, -.5, -.5,
//       ])
//     )
//   })
// })

describe('Cube', () => {
  it('packs twelve outward triangles without padding', () => {
    const origin = { x: 0, y: 0, z: 0 }
    const vertices = Cube(origin, { x: 2, y: 2, z: 2 }, origin)
    expect(vertices.byteLength).toBe(432)
    const faces = new Map<string, number>()
    for (let i = 0; i < vertices.length; i += 9) {
      const [x, y, z, a, b, c, d, e, f] = vertices.subarray(i, i + 9)
      const nx = (b-y)*(f-z) - (c-z)*(e-y)
      const ny = (c-z)*(d-x) - (a-x)*(f-z)
      const nz = (a-x)*(e-y) - (b-y)*(d-x)
      expect(nx*x + ny*y + nz*z).toBe(4)
      const key = [nx, ny, nz].join(',')
      faces.set(key, (faces.get(key) ?? 0) + 1)
    }
    expect(faces.size).toBe(6)
    for (const count of faces.values()) expect(count).toBe(2)
  })

  it('keeps translated and flat meshes bounded under repeated generation', () => {
    const origin = { x: 2, y: -3, z: 5 }
    for (let i = 0; i < 1000; i++) {
      const mesh = Cube(origin, { x: 4, y: 0, z: 2 }, { x: 0, y: 0, z: 0 })
      expect(mesh.length).toBe(108)
      expect(mesh.every((v, j) => j % 3 === 0 ? v === 0 || v === 4 : j % 3 === 1 ? v === -3 : v === 4 || v === 6)).toBe(true)
    }
  })

  it('returns eight ordered corners for a unit cube', () => {
    const position = { x: 0, y: 0, z: 0 }
    const scale    = { x: 1, y: 1, z: 1 }
    const points = corners(position, scale)

    expect(points.length).toEqual(24)
    expect(points).toEqual(new Float32Array([
      // Left, Top, Front
      -0.5, 0.5, 0.5,
      // Right, Top, Front
      0.5, 0.5, 0.5,
      // Right, Top, Back
      0.5, 0.5, -0.5,
      // Left, Top, Back
      -0.5, 0.5, -0.5,
      // Left, Bottom, Front
      -0.5, -0.5, 0.5,
      // Right, Bottom, Front
      0.5, -0.5, 0.5,
      // Right, Bottom, Back
      0.5, -0.5, -0.5,
      // Left, Bottom, Back
      -0.5, -0.5, -0.5,
    ]))
  })
})
