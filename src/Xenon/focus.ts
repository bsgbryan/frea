/** Visible bounds in top-left normalized screen coordinates, for this frame only. */
export type Subject = { x: number, y: number, half_width: number, half_height: number }

/** Return false rather than retaining the last position of a hidden subject. */
export function focus_band(subject: Subject | null, params: Float32Array) {
  if (!subject) return false
  const { x, y, half_width, half_height } = subject
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1 &&
        half_width >= 0 && half_width <= 1 && half_height >= 0 && half_height <= 1)) return false

  // Include the farthest corner, not just the center of the captain's hat.
  const slope = -.12
  params[0] = y - slope * x
  params[1] = slope
  params[2] = Math.max(.055, half_height + Math.abs(slope) * half_width + .012)
  params[3] = .30
  return true
}
