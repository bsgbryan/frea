type Coordinate = {
  x: number
  y: number
  z: number
}

type Extent = Coordinate

type Params = {
  origin: Coordinate
  extent: Extent
}

export const vertex = (
  params: Params,
  offset: Coordinate,
) => {
  const x = (params.origin.x + (params.extent.x * .5)) * offset.x
  const y = (params.origin.y + (params.extent.y * .5)) * offset.y
  const z = (params.origin.z + (params.extent.z * .5)) * offset.z

  return new Float32Array([x, y, z])
}

export const triangle = (params: Params) => {
  const coordinates = new Float32Array(9)

  for (let c = 1; c < 4; c++) {
    const x = c * 0.5 === 1 ?  1 : -1
    const y = c % 3   === 0 ? -1 :  1
    coordinates.set(vertex(params, {x, y, z: -1}), (c - 1) * 3)
  }

  return coordinates
}

// Top ring followed by the matching bottom ring, starting at left-front.
export const corners = (position: Coordinate, scale: Coordinate) => {
  const points = new Float32Array(24)
  for (let i = 0; i < 8; i++) {
    const side = i % 4
    points[i * 3]     = position.x + (side === 0 || side === 3 ? -.5 : .5) * scale.x
    points[i * 3 + 1] = position.y + (i < 4 ? .5 : -.5) * scale.y
    points[i * 3 + 2] = position.z + (side < 2 ? .5 : -.5) * scale.z
  }
  return points
}

// Xenon draws a non-indexed triangle list. Opposite faces reverse winding.
const triangles = [
  0, 1, 2, 0, 2, 3,  6, 5, 4, 7, 6, 4,
  2, 1, 5, 2, 5, 6,  3, 7, 4, 0, 3, 4,
  3, 2, 6, 3, 6, 7,  0, 4, 5, 1, 0, 5,
]

export default (
  position: Coordinate,
  scale:    Coordinate,
  rotation: Coordinate,
) => {
  const points = corners(position, scale)
  const vertices = new Float32Array(triangles.length * 3)
  for (let i = 0; i < triangles.length; i++)
    for (let axis = 0; axis < 3; axis++)
      vertices[i * 3 + axis] = points[triangles[i] * 3 + axis]
  return vertices
}
