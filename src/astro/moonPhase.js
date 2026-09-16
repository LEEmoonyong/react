import { heliocentricPosition } from './ephemeris.js'
import { RAD, angleBetween, normalizeDeg360 } from './math.js'
import { earthOffsetFromBarycenter, moonOffset } from './moons.js'

// 달의 위상. 화면의 달과 같은 위치 계산에서 구하므로, 태양빛이 비추는 모습과 이 값이 일치한다.

/** 삭망월(신월에서 다음 신월까지), 일 */
export const SYNODIC_MONTH_DAYS = 29.530589

// 위상 이름: 태양과 달의 황경 차(0~360도)로 나눈다. 주요 위상은 앞뒤 반나절(약 ±6도) 동안 그 이름으로 부른다.
const KEY_PHASE_WINDOW_DEG = 6
const PHASE_NAMES = [
  [0, '삭(신월)'],
  [90, '상현달'],
  [180, '보름달'],
  [270, '하현달'],
]

export function moonPhaseName(elongationDeg) {
  const e = normalizeDeg360(elongationDeg)
  for (const [center, name] of PHASE_NAMES) {
    const diff = Math.abs(((e - center + 540) % 360) - 180)
    if (diff <= KEY_PHASE_WINDOW_DEG) return name
  }
  if (e < 90) return '초승달'
  if (e < 180) return '차오르는 달'
  if (e < 270) return '기우는 달'
  return '그믐달'
}

/**
 * @returns {{elongationDeg:number, phaseAngleDeg:number, illuminatedFraction:number, ageDays:number, name:string}}
 *   elongationDeg: 지구에서 본 달과 태양의 황경 차 (0 신월, 90 상현, 180 보름, 270 하현)
 *   phaseAngleDeg: 달에서 본 태양과 지구 사이 각 (0이면 보름)
 *   ageDays: 황경 차로 어림한 월령
 */
export function moonPhase(jdTT) {
  const geoMoon = moonOffset('moon', jdTT)
  const emb = heliocentricPosition('earth', jdTT)
  const shift = earthOffsetFromBarycenter(jdTT, geoMoon)
  const earth = { x: emb.x + shift.x, y: emb.y + shift.y, z: emb.z + shift.z }
  const moon = { x: earth.x + geoMoon.x, y: earth.y + geoMoon.y, z: earth.z + geoMoon.z }

  const moonLon = Math.atan2(geoMoon.y, geoMoon.x) * RAD
  const sunLon = Math.atan2(-earth.y, -earth.x) * RAD
  const elongationDeg = normalizeDeg360(moonLon - sunLon)

  const toSun = { x: -moon.x, y: -moon.y, z: -moon.z }
  const toEarth = { x: -geoMoon.x, y: -geoMoon.y, z: -geoMoon.z }
  const phaseAngleDeg = angleBetween(toSun, toEarth) * RAD

  return {
    elongationDeg,
    phaseAngleDeg,
    illuminatedFraction: (1 + Math.cos(phaseAngleDeg / RAD)) / 2,
    ageDays: (elongationDeg / 360) * SYNODIC_MONTH_DAYS,
    name: moonPhaseName(elongationDeg),
  }
}
