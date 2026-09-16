// 라벨 배치 계산. 순수 함수만 둔다.

/**
 * 화면 사각형이 겹치면 우선순위가 낮은 라벨을 숨긴다 (우선순위 숫자가 작을수록 먼저 자리를 잡는다).
 * @param {{id:string, x:number, y:number, width:number, height:number, priority:number, visible:boolean}[]} items
 * @param {number} [padding] 라벨 사이 최소 간격(px)
 * @returns {Set<string>} 화면에 보일 라벨 id
 */
export function resolveOverlaps(items, padding = 2) {
  const placed = []
  const shown = new Set()
  const candidates = items.filter((item) => item.visible).sort((a, b) => a.priority - b.priority)
  for (const item of candidates) {
    const overlaps = placed.some(
      (p) =>
        item.x < p.x + p.width + padding &&
        item.x + item.width + padding > p.x &&
        item.y < p.y + p.height + padding &&
        item.y + item.height + padding > p.y,
    )
    if (!overlaps) {
      placed.push(item)
      shown.add(item.id)
    }
  }
  return shown
}

/**
 * 카메라에서 대상까지의 선분이 구를 지나가는지 (대상이 그 구에 가려지는지).
 * 대상 자신의 구는 넘기지 말 것.
 */
export function segmentHitsSphere(origin, target, center, radius) {
  const dx = target.x - origin.x
  const dy = target.y - origin.y
  const dz = target.z - origin.z
  const lengthSq = dx * dx + dy * dy + dz * dz
  if (lengthSq === 0) return false
  const t = ((center.x - origin.x) * dx + (center.y - origin.y) * dy + (center.z - origin.z) * dz) / lengthSq
  if (t <= 0 || t >= 1) return false // 구가 카메라 뒤나 대상보다 멀리 있음
  const cx = origin.x + dx * t - center.x
  const cy = origin.y + dy * t - center.y
  const cz = origin.z + dz * t - center.z
  return cx * cx + cy * cy + cz * cz < radius * radius
}

/** 구의 화면상 반지름(px). fov는 세로 시야각(도), viewportHeight는 px */
export function projectedRadiusPx(radius, distance, fovDeg, viewportHeight) {
  if (distance <= radius) return Infinity
  return (radius / (distance * Math.tan((fovDeg * Math.PI) / 360))) * (viewportHeight / 2)
}

/**
 * 화면의 한 점(자유 비행의 조준점)에 겹친 천체 중 카메라에 가장 가까운 것을 고른다.
 * 작은 천체도 조준할 수 있게 반경을 최소 minRadiusPx로 넓혀 본다.
 * @param {{id:string, x:number, y:number, radiusPx:number, distance:number, visible:boolean}[]} items
 * @returns {string|null}
 */
export function pickAtScreenPoint(items, point, minRadiusPx = 14) {
  let best = null
  for (const item of items) {
    if (!item.visible) continue
    const reach = Math.max(item.radiusPx, minRadiusPx)
    if (Math.hypot(item.x - point.x, item.y - point.y) > reach) continue
    if (!best || item.distance < best.distance) best = item
  }
  return best ? best.id : null
}
