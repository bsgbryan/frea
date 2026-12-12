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

export default (
  position: Coordinate,
  scale:    Coordinate,
  rotation: Coordinate,
) => {
  const points = new Float32Array(8 * 3)

  for (let pass = 0; pass < 4; pass++) {
    const x = pass === 0 || pass === 3 ? -scale.x : scale.x
    const z = pass >   1               ? -scale.z : scale.z
    const t = pass * 3
    const b = points.length - (3 + (pass * 3))

    // Top
    points[t]   = position.x + (x       * .5)
    points[t+1] = position.y + (scale.y * .5)
    points[t+2] = position.z + (z       * .5)

    // Bottom
    points[b]   = position.x + ( x       * .5)
    points[b+1] = position.y + (-scale.y * .5)
    points[b+2] = position.z + ( z       * .5)
  }

  const vertices = new Float32Array(6 * 9 * 6)

  for (let axis = 0; axis < 3; axis++) {
    const v = axis * 36

    let top_one    = 0
    let bottom_one = 7 * 3
    if (axis === 1) {
      top_one    = 2 * 3
      bottom_one = 7 * 3
    }
    if (axis === 2) {
      top_one    = 3 * 3
      bottom_one = 6 * 3
    }

    let top_two    = 1 * 3
    let bottom_two = 6 * 3
    if (axis === 1) {
      top_two    = 1 * 3
      bottom_two = 4 * 3
    }
    if (axis === 2) {
      top_two    = 2 * 3
      bottom_two = 7 * 3
    }

    let top_three    = 2 * 3
    let bottom_three = 5 * 3
    if (axis === 1) {
      top_three    = 6 * 3
      bottom_three = 3 * 3
    }
    if (axis === 2) {
      top_three    = 5 * 3
      bottom_three = 0
    }

    let top_four    = 3 * 3
    let bottom_four = 4 * 3
    if (axis === 1) {
      top_four    = 5 * 3
      bottom_four = 0
    }
    if (axis === 2) {
      top_four    = 4 * 3
      bottom_four = 1 * 3
    }

    // TOP
    // Triangle 1
    vertices[v]   = points[top_one]
    vertices[v+1] = points[top_one+1]
    vertices[v+2] = points[top_one+2]

    vertices[v+3] = points[top_two]
    vertices[v+4] = points[top_two+1]
    vertices[v+5] = points[top_two+2]

    vertices[v+6] = points[top_three]
    vertices[v+7] = points[top_three+1]
    vertices[v+8] = points[top_three+2]

    // Triangle 2
    vertices[v+ 9] = points[top_one]
    vertices[v+10] = points[top_one+1]
    vertices[v+11] = points[top_one+2]

    vertices[v+12] = points[top_three]
    vertices[v+13] = points[top_three+1]
    vertices[v+14] = points[top_three+2]

    vertices[v+15] = points[top_four]
    vertices[v+16] = points[top_four+1]
    vertices[v+17] = points[top_four+2]

    // BOTTOM
    // Triangle 1
    vertices[v+24] = points[bottom_one]
    vertices[v+25] = points[bottom_one+1]
    vertices[v+26] = points[bottom_one+2]

    vertices[v+21] = points[bottom_two]
    vertices[v+22] = points[bottom_two+1]
    vertices[v+23] = points[bottom_two+2]

    vertices[v+18] = points[bottom_three]
    vertices[v+19] = points[bottom_three+1]
    vertices[v+20] = points[bottom_three+2]

    // Triangle 2
    vertices[v+33] = points[bottom_one]
    vertices[v+34] = points[bottom_one+1]
    vertices[v+35] = points[bottom_one+2]

    vertices[v+30] = points[bottom_three]
    vertices[v+31] = points[bottom_three+1]
    vertices[v+32] = points[bottom_three+2]

    vertices[v+27] = points[bottom_four]
    vertices[v+28] = points[bottom_four+1]
    vertices[v+29] = points[bottom_four+2]
  }

  return vertices
}
