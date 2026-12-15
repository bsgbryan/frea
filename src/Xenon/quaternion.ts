import {
  Coordinate,
  Quaternion,
  Vector3D,
} from "@/Athenaeum/types"

// 1. Create a unit quaternion from a normalized axis [x, y, z] and angle (in radians)
export const create = (
  axis:  Coordinate,
  angle: number,
): Quaternion => {
  const halfAngle = angle * .5;
  const s = Math.sin(halfAngle);
  
  return {
    x: axis[0] * s,
    y: axis[1] * s,
    z: axis[2] * s,
    w: Math.cos(halfAngle),
  };
}

// 2. Multiply two quaternions (q1 * q2) to combine rotations
export const multiply = (
  a: Quaternion,
  b: Quaternion,
): Quaternion => {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
  };
}

// 3. Apply a quaternion rotation to a 3D vector [vx, vy, vz]
export const rotate = (
  v: Vector3D,
  q: Quaternion,
) => {
  // Represent the vector as a pure quaternion (w = 0)
  const vQuat = { x: v[0], y: v[1], z: v[2], w: 0 };
  
  // Conjugate of a unit quaternion acts as its inverse
  const qConjugate = { x: -q.x, y: -q.y, z: -q.z, w: q.w };
  
  // Compute q * v * q^-1
  const temp = multiply(q, vQuat);
  const rotated = multiply(temp, qConjugate);
  
  return [rotated.x, rotated.y, rotated.z];
}
