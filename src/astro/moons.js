import { JUPITER_MOON_IDS, jupiterMoonState, moonGeocentric, moonGeocentricState } from './astronomyEngine.js'
import { GM_EARTH_KM3_S2, GM_JUPITER_KM3_S2, GM_MOON_KM3_S2, gmToAu3PerDay2 } from './constants.js'
import { elementsFromState } from './orbitElements.js'

// 위성의 위치는 모행성 중심 기준으로 구한다.
// - 달: astronomy-engine GeoMoon (Horizons 대비 수십 km 이내)
// - 갈릴레이 위성: astronomy-engine JupiterMoons (Lieske L1.2, Horizons 대비 1000 km 이내)
//
// 행성 위치 계산은 지구–달 질량중심(EMB)을 주므로, 지구 중심은 EMB에서 달 반대쪽으로
// 달 거리의 1/(1 + 지구/달 질량비)만큼(약 4,670 km) 떨어져 있다.

/** 지구 질량 / 달 질량 */
export const EARTH_MOON_MASS_RATIO = GM_EARTH_KM3_S2 / GM_MOON_KM3_S2

const EMB_TO_EARTH = 1 / (1 + EARTH_MOON_MASS_RATIO)

/**
 * 위성 목록. gmKm3S2는 궤도 요소 계산에 쓰는 중심 GM이다.
 * 달은 지구 주위를 돌지만 지구도 함께 흔들리므로 두 천체의 GM 합을 쓴다(2체 문제의 상대 운동).
 */
export const MOONS = {
  moon: { parent: 'earth', gmKm3S2: GM_EARTH_KM3_S2 + GM_MOON_KM3_S2 },
  io: { parent: 'jupiter', gmKm3S2: GM_JUPITER_KM3_S2 },
  europa: { parent: 'jupiter', gmKm3S2: GM_JUPITER_KM3_S2 },
  ganymede: { parent: 'jupiter', gmKm3S2: GM_JUPITER_KM3_S2 },
  callisto: { parent: 'jupiter', gmKm3S2: GM_JUPITER_KM3_S2 },
}

export const MOON_IDS = Object.keys(MOONS)

export const isMoon = (id) => id in MOONS

export function moonParent(id) {
  return MOONS[id]?.parent ?? null
}

/** 모행성 중심에서 본 위성의 위치와 속도 (J2000 황도, AU·AU/일) */
export function moonState(id, jdTT) {
  if (id === 'moon') return moonGeocentricState(jdTT)
  if (JUPITER_MOON_IDS.includes(id)) return jupiterMoonState(id, jdTT)
  throw new Error(`알 수 없는 위성: ${id}`)
}

/** 모행성 중심에서 본 위성의 위치 (J2000 황도, AU). 매 프레임 쓰므로 속도를 계산하지 않는 경로를 쓴다 */
export function moonOffset(id, jdTT, out = {}) {
  if (id === 'moon') return moonGeocentric(jdTT, out)
  const { position } = moonState(id, jdTT)
  out.x = position.x
  out.y = position.y
  out.z = position.z
  return out
}

/** 모행성 중심 접촉 궤도 요소. a는 AU, n은 도/일 */
export function moonElements(id, jdTT) {
  const { position, velocity } = moonState(id, jdTT)
  return elementsFromState(position, velocity, gmToAu3PerDay2(MOONS[id].gmKm3S2))
}

/**
 * 지구–달 질량중심에서 지구 중심까지의 벡터 (AU).
 * @param {{x,y,z}} [geoMoon] 이미 구한 달의 지구 중심 위치
 */
export function earthOffsetFromBarycenter(jdTT, geoMoon = moonGeocentric(jdTT), out = {}) {
  out.x = -geoMoon.x * EMB_TO_EARTH
  out.y = -geoMoon.y * EMB_TO_EARTH
  out.z = -geoMoon.z * EMB_TO_EARTH
  return out
}
