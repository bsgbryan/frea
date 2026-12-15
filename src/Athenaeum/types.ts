export type Coordinate = {
  x: number
  y: number
  z: number
}

export type Transform = {
  position: Coordinate
  rotation: Coordinate
  scale:    Coordinate
}

export type Quaternion = Coordinate & {
  w: number
}

export type Vector3D = Coordinate