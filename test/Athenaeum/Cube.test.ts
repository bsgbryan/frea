import Cube from "@/Athenaeum/meshes/Cube"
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
  it('does stuff', () => {
    const position = { x: 0, y: 0, z: 0 }
    const scale    = { x: 1, y: 1, z: 1 }
    const rotation = { x: 0, y: 0, z: 0 }
    const points = Cube(position, scale, rotation)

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
