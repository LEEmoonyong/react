import { GM_SUN_AU3_D2 } from './constants.js'
import { RAD, TAU, normalizeDeg180, normalizeDeg360 } from './math.js'

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})
const norm = (a) => Math.sqrt(dot(a, a))
const clamp1 = (x) => Math.min(1, Math.max(-1, x))

/**
 * 위치·속도 벡터 → 그 순간의 케플러 요소(접촉 궤도).
 * 궤도선을 이 요소로 그리면 천체가 궤도선 위에 정확히 놓인다.
 * @param {{x:number, y:number, z:number}} r 태양 중심 J2000 황도 위치, AU
 * @param {{x:number, y:number, z:number}} v 속도, AU/일
 * @param {number} [gm] 중심 천체의 GM, AU³/일²
 * @returns {{a:number, e:number, I:number, omega:number, Omega:number, M:number, n:number}}
 *   a는 AU, 각도는 도, n(평균 운동)은 도/일
 */
export function elementsFromState(r, v, gm = GM_SUN_AU3_D2) {
  const rMag = norm(r)
  const v2 = dot(v, v)
  const rv = dot(r, v)
  const h = cross(r, v)
  const hMag = norm(h)

  const a = 1 / (2 / rMag - v2 / gm) // 에너지 식 v² = GM(2/r − 1/a)
  const eVec = {
    x: ((v2 - gm / rMag) * r.x - rv * v.x) / gm,
    y: ((v2 - gm / rMag) * r.y - rv * v.y) / gm,
    z: ((v2 - gm / rMag) * r.z - rv * v.z) / gm,
  }
  const e = norm(eVec)
  const I = Math.acos(clamp1(h.z / hMag))

  // 승교점 방향 = ẑ × h
  const node = { x: -h.y, y: h.x, z: 0 }
  const nodeMag = Math.hypot(node.x, node.y)
  const Omega = nodeMag > 1e-12 ? Math.atan2(node.y, node.x) : 0

  let omega = 0
  if (e > 1e-9) {
    if (nodeMag > 1e-12) {
      omega = Math.acos(clamp1(dot(node, eVec) / (nodeMag * e)))
      if (eVec.z < 0) omega = TAU - omega
    } else {
      // 경사가 0이면 승교점이 없으므로 근일점 경도를 그대로 쓴다
      omega = Math.atan2(eVec.y, eVec.x)
    }
  }

  // 진근점이각 ν: 근일점(원궤도면 승교점) 기준 각
  const ref = e > 1e-9 ? eVec : nodeMag > 1e-12 ? node : { x: 1, y: 0, z: 0 }
  let nu = Math.acos(clamp1(dot(ref, r) / (norm(ref) * rMag)))
  const pastHalf = e > 1e-9 ? rv < 0 : nodeMag > 1e-12 ? r.z < 0 : r.y < 0
  if (pastHalf) nu = TAU - nu

  let M
  if (e > 1) {
    // 쌍곡선: tanh(H/2) = √((e−1)/(e+1))·tan(ν/2), 평균근점이각은 360도로 되돌리지 않는다
    const H = 2 * Math.atanh(Math.sqrt((e - 1) / (e + 1)) * Math.tan(normalizeDeg180(nu * RAD) * (Math.PI / 360)))
    M = (e * Math.sinh(H) - H) * RAD
  } else {
    const E = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(nu), e + Math.cos(nu))
    M = normalizeDeg360((E - e * Math.sin(E)) * RAD)
  }

  return {
    a,
    e,
    I: I * RAD,
    omega: normalizeDeg360(omega * RAD),
    Omega: normalizeDeg360(Omega * RAD),
    M,
    n: Math.sqrt(gm / Math.abs(a) ** 3) * RAD,
  }
}
