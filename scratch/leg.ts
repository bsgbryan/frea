// Frea scratch study · original geometry by Mira (ChatGPT) for Bryan Maynard.
export type Point = {x:number, y:number}
export const thigh = .96, shin = .84, stance = .56

// Intersect two circles. The positive perpendicular keeps the knee on one
// side of the hip-to-target line. At coincidence choose down deterministically.
export function solve(hip: Point, target: Point) {
  if (![hip.x,hip.y,target.x,target.y].every(n => Number.isFinite(n) && Math.abs(n)<=10))
    throw new RangeError('Joint coordinates must be finite and within ±10')
  const dx = target.x-hip.x, dy = target.y-hip.y, distance = Math.hypot(dx,dy)
  const scale = Math.max(Math.abs(dx),Math.abs(dy))
  const norm = scale ? Math.hypot(dx/scale,dy/scale) : 1
  const x = scale ? dx/scale/norm : 0, y = scale ? dy/scale/norm : -1
  const near = thigh-shin, far = thigh+shin
  const reach = Math.max(near,Math.min(distance,far))
  const along = (reach*reach+thigh*thigh-shin*shin)/(2*reach)
  const bend = reach===near || reach===far ? 0 : Math.sqrt(Math.max(0,thigh*thigh-along*along))
  const knee = {x:hip.x+x*along-y*bend,y:hip.y+y*along+x*bend}
  const miss = Math.abs(distance-reach)
  const foot = miss ? {x:hip.x+reach*x,y:hip.y+reach*y} : {...target}
  return {hip:{...hip},target:{...target},knee,foot,miss,reachable:miss<=1e-12}
}

export function ground(x: number, rise: number) {
  const u = Math.min(1,Math.max(0,(x+.34)/.68))
  return rise*u*u*(3-2*u)
}

// Re-evaluate the surface even during a step. Only the target path is
// prescribed; neither joint angles nor the achieved contact are keyframed.
export function placement(from: number, progress: number, rise: number) {
  if (Math.abs(from)!==stance || !(progress>=0 && progress<=1) || !(rise>=-.22 && rise<=.48))
    throw new RangeError('Invalid foothold, step or terrain')
  const u = progress*progress*(3-2*progress)
  const x = from*(1-2*u)
  return {x,y:ground(x,rise)+.38*4*u*(1-u)}
}
