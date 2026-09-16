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
  const earthDistanceAU = id === 'earth' ? null : distance(position, earth)
  const elements = osculatingElements(id, jdTT)

  return {
    sunDistanceAU,
    earthDistanceAU,
    lightTimeFromSunSeconds: (sunDistanceAU * AU_KM) / C_KM_S,
    lightTimeToEarthSeconds: earthDistanceAU === null ? null : (earthDistanceAU * AU_KM) / C_KM_S,
    speedKmS: visVivaSpeedKmS(sunDistanceAU, elements.a),
    periodDays: orbitalPeriodDays(elements.a),
    perihelionAU: perihelionAU(elements.a, elements.e),
    aphelionAU: aphelionAU(elements.a, elements.e),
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
 */
export function keplerSteps(id, jdTT) {
  if (id === 'sun') return null
  const isPlanet = PLANET_IDS.includes(id)
  const elements = isPlanet ? standishPlanetElements(id, jdTT) : osculatingElements(id, jdTT)
  const M = normalizeDeg180(elements.M)
  const E = solveKepler(M * DEG, elements.e)
  const nu = trueAnomalyFromEccentric(E, elements.e) * RAD
  const r = elements.a * (1 - elements.e * Math.cos(E))
  const kepler = positionFromElements(elements)
  const precise = heliocentricPosition(id, jdTT)

  return {
    source: isPlanet ? 'JPL 평균 궤도 요소' : '궤도 요소',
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
