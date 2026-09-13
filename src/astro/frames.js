import { OBLIQUITY_J2000_DEG } from './constants.js'
import { DEG, RAD, normalizeDeg360 } from './math.js'

// 좌표계 변환. 모든 함수는 out에 결과를 써서 반환한다(프레임마다 새 객체를 만들지 않도록).
// 입력과 out이 같은 객체여도 된다. Three.js Vector3도 out으로 쓸 수 있다.

const COS_EPS = Math.cos(OBLIQUITY_J2000_DEG * DEG)
const SIN_EPS = Math.sin(OBLIQUITY_J2000_DEG * DEG)

/** J2000 적도 좌표 → J2000 황도 좌표 (x축 = 춘분점 방향으로 공통) */
export function equatorialToEcliptic(v, out = {}) {
  const { x, y, z } = v
  out.x = x
  out.y = COS_EPS * y + SIN_EPS * z
  out.z = -SIN_EPS * y + COS_EPS * z
  return out
}

/** J2000 황도 좌표 → J2000 적도 좌표 */
export function eclipticToEquatorial(v, out = {}) {
  const { x, y, z } = v
  out.x = x
  out.y = COS_EPS * y - SIN_EPS * z
  out.z = SIN_EPS * y + COS_EPS * z
  return out
}

/** 적경·적위(도) → 적도 좌표 단위 벡터 */
export function raDecToVector(raDeg, decDeg, out = {}) {
  const ra = raDeg * DEG
  const dec = decDeg * DEG
  out.x = Math.cos(dec) * Math.cos(ra)
  out.y = Math.cos(dec) * Math.sin(ra)
  out.z = Math.sin(dec)
  return out
}

/** 벡터 → 경도·위도(도)와 거리. 황도 좌표면 황경·황위, 적도 좌표면 적경·적위 */
export function toSpherical(v) {
  const r = Math.hypot(v.x, v.y, v.z)
  return {
    lon: normalizeDeg360(Math.atan2(v.y, v.x) * RAD),
    lat: Math.asin(v.z / r) * RAD,
    r,
  }
}

/**
 * 황도 좌표(Z가 황도 북극) → 씬 좌표(Three.js, Y가 위): (x, z, −y).
 * 거울 반전이 없는 회전이라, 황도 북극(+Y)에서 내려다보면 행성이 반시계 방향으로 돈다.
 */
export function eclipticToScene(v, out = {}) {
  const { x, y, z } = v
  out.x = x
  out.y = z
  out.z = -y
  return out
}
