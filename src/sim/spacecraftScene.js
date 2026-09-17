import { BODIES } from '../data/bodies.js'
import { sceneDistance, sceneRadius, toScene } from './scale.js'

// 탐사선의 씬 위치.
// 교육용 스케일은 행성을 실제보다 훨씬 크게 그리므로(목성 반지름이 약 1,000만 km에 해당) 근접 통과하는 탐사선이
// 행성 구 안으로 들어가 보인다. 행성 가까이에서는 행성 중심에서의 방향은 지키고 거리를
// √((k·d)² + (1.4·R)²) 로 바꿔 구 바깥에 두고, 멀어지면 보통의 위치로 부드럽게 되돌린다.
//   d: 실제 거리(AU), k: 그 행성 부근의 씬 배율(씬 거리/AU), R: 행성의 씬 반지름

/** 보정할 행성과 태양 거리 범위(AU, 근일점–원일점에 여유를 둔 값). 범위 밖이면 행성 위치를 계산하지 않는다 */
export const FLYBY_PLANETS = {
  earth: [0.9, 1.1],
  jupiter: [4.3, 6.1],
  saturn: [8.4, 10.7],
  uranus: [17.7, 20.7],
  neptune: [29.2, 31],
  pluto: [29, 50],
}

const BLEND_START_AU = 0.25
const BLEND_END_AU = 0.6
const CLEARANCE = 1.4

const smoothstep = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

const planetScene = {}
const local = {}

/**
 * @param {{x,y,z}} helio 탐사선의 태양 중심 위치(AU)
 * @param {(id: string) => {x,y,z}} planetHelio 행성의 태양 중심 위치(AU)를 돌려주는 함수 (필요할 때만 부른다)
 */
export function spacecraftScenePosition(helio, planetHelio, scaleMode, out = {}) {
  toScene(helio, scaleMode, out)
  if (scaleMode === 'real') return out

  const r = Math.hypot(helio.x, helio.y, helio.z)
  let nearest = null
  let nearestDistance = BLEND_END_AU
  let nearestPosition = null
  for (const [id, [min, max]] of Object.entries(FLYBY_PLANETS)) {
    if (r < min || r > max) continue
    const p = planetHelio(id)
    const d = Math.hypot(helio.x - p.x, helio.y - p.y, helio.z - p.z)
    if (d < nearestDistance) {
      nearest = id
      nearestDistance = d
      nearestPosition = p
    }
  }
  if (!nearest) return out

  const p = nearestPosition
  const d = nearestDistance
  const rp = Math.hypot(p.x, p.y, p.z)
  const k = sceneDistance(rp, scaleMode) / rp
  const radius = sceneRadius(BODIES[nearest].radiusKm, scaleMode)
  const f = Math.hypot(k * d, CLEARANCE * radius)
  toScene(p, scaleMode, planetScene)
  // 황도 → 씬 축 변환 (x, z, −y)
  const inv = d > 0 ? 1 / d : 0
  local.x = planetScene.x + (helio.x - p.x) * inv * f
  local.y = planetScene.y + (helio.z - p.z) * inv * f
  local.z = planetScene.z - (helio.y - p.y) * inv * f

  const w = 1 - smoothstep(BLEND_START_AU, BLEND_END_AU, d)
  out.x += (local.x - out.x) * w
  out.y += (local.y - out.y) * w
  out.z += (local.z - out.z) * w
  return out
}
