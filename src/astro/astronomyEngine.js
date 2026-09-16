import { AstroTime, Body, GeoMoon, GeoMoonState, HelioState, HelioVector, JupiterMoons } from 'astronomy-engine'
import { JD_J2000 } from './constants.js'
import { equatorialToEcliptic } from './frames.js'

// astronomy-engine(VSOP87 등)은 근현대에 케플러 근사식보다 훨씬 정확하다(§4.2).
// 결과가 J2000 적도 좌표(EQJ)로 오므로 황도 좌표로 바꿔 돌려준다.

/** 이 모듈로 계산할 수 있는 천체 */
const AE_BODY = {
  mercury: Body.Mercury,
  venus: Body.Venus,
  earth: Body.EMB, // 지구–달 질량중심 (Standish 표와 같은 기준)
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
  uranus: Body.Uranus,
  neptune: Body.Neptune,
  pluto: Body.Pluto,
}

export const ENGINE_BODY_IDS = Object.keys(AE_BODY)

function timeFromJdTT(jdTT) {
  return AstroTime.FromTerrestrialTime(jdTT - JD_J2000)
}

/** 태양 중심 J2000 황도 좌표, AU */
export function engineHeliocentric(id, jdTT, out = {}) {
  return equatorialToEcliptic(HelioVector(AE_BODY[id], timeFromJdTT(jdTT)), out)
}

/** 태양 중심 J2000 황도 위치(AU)와 속도(AU/일) — 접촉 궤도 요소 계산용 */
export function engineHeliocentricState(id, jdTT) {
  const s = HelioState(AE_BODY[id], timeFromJdTT(jdTT))
  return {
    position: equatorialToEcliptic({ x: s.x, y: s.y, z: s.z }),
    velocity: equatorialToEcliptic({ x: s.vx, y: s.vy, z: s.vz }),
  }
}

/** 달의 지구 중심 J2000 황도 좌표, AU */
export function moonGeocentric(jdTT, out = {}) {
  return equatorialToEcliptic(GeoMoon(timeFromJdTT(jdTT)), out)
}

/** 달의 지구 중심 J2000 황도 위치(AU)와 속도(AU/일) */
export function moonGeocentricState(jdTT) {
  const s = GeoMoonState(timeFromJdTT(jdTT))
  return {
    position: equatorialToEcliptic({ x: s.x, y: s.y, z: s.z }),
    velocity: equatorialToEcliptic({ x: s.vx, y: s.vy, z: s.vz }),
  }
}

export const JUPITER_MOON_IDS = ['io', 'europa', 'ganymede', 'callisto']

// 네 위성을 한 번에 계산하므로 같은 시각의 결과를 재사용한다 (한 프레임에 네 번 불리는 경우)
let jupiterCache = { jdTT: NaN, moons: null }

/** 갈릴레이 위성의 목성 중심 J2000 황도 위치(AU)와 속도(AU/일) */
export function jupiterMoonState(id, jdTT) {
  if (jupiterCache.jdTT !== jdTT) {
    jupiterCache = { jdTT, moons: JupiterMoons(timeFromJdTT(jdTT)) }
  }
  const s = jupiterCache.moons[id]
  if (!s) throw new Error(`목성 위성이 아닙니다: ${id}`)
  return {
    position: equatorialToEcliptic({ x: s.x, y: s.y, z: s.z }),
    velocity: equatorialToEcliptic({ x: s.vx, y: s.vy, z: s.vz }),
  }
}
