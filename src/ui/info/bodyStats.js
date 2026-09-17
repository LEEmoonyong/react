import { AU_KM, C_KM_S } from '../../astro/constants.js'
import { aphelionAU, orbitalPeriodDays, perihelionAU, trueAnomalyFromEccentric, visVivaSpeedKmS } from '../../astro/derived.js'
import {
  PLANET_IDS,
  ephemerisSource,
  heliocentricPosition,
  osculatingElements,
  standishPlanetElements,
} from '../../astro/ephemeris.js'
import { positionFromElements, solveKepler } from '../../astro/kepler.js'
import { DEG, RAD, angleBetween, length, normalizeDeg180 } from '../../astro/math.js'
import { moonPhase } from '../../astro/moonPhase.js'
import { MOONS, isMoon, moonOffset } from '../../astro/moons.js'
import { obliquityDeg, spinRateDegPerDay } from '../../astro/rotation.js'

// 정보 패널의 "지금" 값. 궤도·자전 계산에서 바로 구한다.

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

/** 자전 주기(시간). IAU 북극 기준 역자전이면 음수 */
function rotationHours(id, jdUT) {
  const rate = spinRateDegPerDay(id, jdUT)
  return (360 / Math.abs(rate)) * 24 * Math.sign(rate)
}

export function bodyStats(id, jdUT, jdTT) {
  const earth = heliocentricPosition('earth', jdTT)

  if (id === 'sun') {
    const earthDistanceAU = length(earth)
    return {
      earthDistanceAU,
      lightTimeToEarthSeconds: (earthDistanceAU * AU_KM) / C_KM_S,
      rotationHours: rotationHours('sun', jdUT),
    }
  }

  const position = heliocentricPosition(id, jdTT)
  const sunDistanceAU = length(position)
  const elements = osculatingElements(id, jdTT)
  // 위성은 모행성 중심 궤도: 거리·속도·주기를 모행성 기준으로 구한다
  const moon = isMoon(id) ? MOONS[id] : null
  const orbitDistanceAU = moon ? length(moonOffset(id, jdTT)) : sunDistanceAU
  const gm = moon?.gmKm3S2
  // 달의 "지구까지"는 지구 중심 기준(질량중심과 약 4,670 km 차이)
  const earthDistanceAU = id === 'earth' ? null : id === 'moon' ? orbitDistanceAU : distance(position, earth)

  return {
    sunDistanceAU,
    earthDistanceAU,
    parentId: moon?.parent ?? null,
    parentDistanceKm: moon ? orbitDistanceAU * AU_KM : null,
    lightTimeFromSunSeconds: (sunDistanceAU * AU_KM) / C_KM_S,
    lightTimeToEarthSeconds: earthDistanceAU === null ? null : (earthDistanceAU * AU_KM) / C_KM_S,
    speedKmS: visVivaSpeedKmS(orbitDistanceAU, elements.a, gm),
    // 쌍곡선 궤도(e > 1)는 돌아오지 않으므로 공전 주기와 원일점이 없다
    unbound: elements.e >= 1,
    periodDays: elements.e < 1 ? orbitalPeriodDays(elements.a, gm) : null,
    perihelionAU: perihelionAU(elements.a, elements.e),
    aphelionAU: elements.e < 1 ? aphelionAU(elements.a, elements.e) : null,
    phase: id === 'moon' ? moonPhase(jdTT) : null,
    eccentricity: elements.e,
    inclinationDeg: elements.I,
    obliquityDeg: obliquityDeg(id, jdUT),
    rotationHours: rotationHours(id, jdUT),
    source: ephemerisSource(id, jdTT),
  }
}

/**
 * "어떻게 계산하나요?"에 보여 줄 케플러 계산 과정.
 * 행성은 JPL 평균 궤도 요소로 직접 풀고, 화면에 쓰는 정밀 위치와의 차이(섭동의 효과)를 함께 준다.
 * 왜소행성은 화면 위치 자체가 케플러 계산이라 차이가 0이다.
 * 위성은 그 순간의 위치·속도로 구한 모행성 중심 접촉 궤도 요소를 쓴다.
 */
export function keplerSteps(id, jdTT) {
  if (id === 'sun') return null
  const isPlanet = PLANET_IDS.includes(id)
  const moon = isMoon(id)
  const elements = isPlanet ? standishPlanetElements(id, jdTT) : osculatingElements(id, jdTT)
  if (elements.e >= 1) return null // 쌍곡선 궤도는 타원용 케플러 방정식 단계로 설명할 수 없다
  const M = normalizeDeg180(elements.M)
  const E = solveKepler(M * DEG, elements.e)
  const nu = trueAnomalyFromEccentric(E, elements.e) * RAD
  const r = elements.a * (1 - elements.e * Math.cos(E))
  const kepler = positionFromElements(elements)
  const precise = moon ? moonOffset(id, jdTT) : heliocentricPosition(id, jdTT)

  return {
    source: isPlanet ? 'JPL 평균 궤도 요소' : moon ? '그 순간의 위치·속도로 구한 궤도 요소' : '궤도 요소',
    kind: isPlanet ? 'mean' : moon ? 'osculating' : 'screen',
    centerId: moon ? MOONS[id].parent : 'sun',
    a: elements.a,
    e: elements.e,
    M,
    E: E * RAD,
    nu,
    r,
    differenceArcsec: angleBetween(kepler, precise) * RAD * 3600,
    differenceKm: Math.abs(length(kepler) - length(precise)) * AU_KM,
  }
}
