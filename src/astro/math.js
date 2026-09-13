export const DEG = Math.PI / 180
export const RAD = 180 / Math.PI
export const TAU = 2 * Math.PI

/** 각도(도)를 [0, 360) 범위로 */
export function normalizeDeg360(deg) {
  const r = deg % 360
  return r < 0 ? r + 360 : r
}

/** 각도(도)를 [-180, 180) 범위로 */
export function normalizeDeg180(deg) {
  return normalizeDeg360(deg + 180) - 180
}

/** 벡터 길이 */
export function length(v) {
  return Math.hypot(v.x, v.y, v.z)
}

/** 두 벡터 사이의 각, 라디안 (0…π) */
export function angleBetween(a, b) {
  const cx = a.y * b.z - a.z * b.y
  const cy = a.z * b.x - a.x * b.z
  const cz = a.x * b.y - a.y * b.x
  return Math.atan2(Math.hypot(cx, cy, cz), a.x * b.x + a.y * b.y + a.z * b.z)
}
