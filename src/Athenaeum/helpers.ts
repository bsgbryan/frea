// Taken from https://www.js-craft.io/blog/clamp-numbers-in-javascript/
export const clamp = (
  value: number,
  min: number,
  max: number
) => Math.min(Math.max(value, min), max)

export const frustum_planes = (
  m: Float32Array,
  outArray: Float32Array<ArrayBuffer> ,
  floatOffset: number,
) => {
  // Helper to access column-major matrix rows
  const row = (r: number) => [m[r], m[4 + r], m[8 + r], m[12 + r]];
  const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);

  const planes = [
    [r3[0] + r0[0], r3[1] + r0[1], r3[2] + r0[2], r3[3] + r0[3]], // Left
    [r3[0] - r0[0], r3[1] - r0[1], r3[2] - r0[2], r3[3] - r0[3]], // Right
    [r3[0] + r1[0], r3[1] + r1[1], r3[2] + r1[2], r3[3] + r1[3]], // Bottom
    [r3[0] - r1[0], r3[1] - r1[1], r3[2] - r1[2], r3[3] - r1[3]], // Top
    [r2[0],         r2[1],         r2[2],         r2[3]],         // Near (WebGPU Z: 0..1)
    [r3[0] - r2[0], r3[1] - r2[1], r3[2] - r2[2], r3[3] - r2[3]], // Far
  ];

  // Normalize each plane so distance checks match world-space radius
  for (let i = 0; i < 6; i++) {
    const [nx, ny, nz, d] = planes[i];
    const invLen = 1.0 / Math.hypot(nx, ny, nz);
    const base = floatOffset + i * 4;
    outArray[base + 0] = nx * invLen;
    outArray[base + 1] = ny * invLen;
    outArray[base + 2] = nz * invLen;
    outArray[base + 3] = d * invLen;
  }
}
