import {
  PLANET_TABLE1,
  PLANET_TABLE2,
  PLANET_TABLE2B,
  TABLE1_YEARS,
  TABLE2_YEARS,
} from '../data/planetElements.js'
import { SMALL_BODY_ELEMENT_SETS } from '../data/smallBodyElements.js'
import { engineHeliocentric, engineHeliocentricState } from './astronomyEngine.js'
import { earthOffsetFromBarycenter, isMoon, moonElements, moonOffset, moonParent } from './moons.js'
import { isSpacecraft, spacecraftActive, spacecraftPosition, spacecraftVelocity } from './spacecraft.js'
import { propagateMeanMotion, standishElements, standishPosition } from './kepler.js'
import { elementsFromState } from './orbitElements.js'
import { calendarToJd, centuriesSinceJ2000 } from './time.js'

// 천체 id → 태양 중심 J2000 황도 좌표(AU).
// 기간마다 더 정확한 방식을 쓴다(§4.2 실측표):
//   서기 1000–3000년: astronomy-engine (근현대에 Horizons와 수십 초각 이내)
//   그 밖: JPL Standish Table 2 (기원전으로 갈수록 astronomy-engine보다 정확)
//   소천체: Horizons 다중 시점 접촉 궤도 요소

export const PLANET_IDS = Object.keys(PLANET_TABLE1)
export const DWARF_PLANET_IDS = ['ceres', 'pluto', 'eris', 'haumea', 'makemake']

const yearStartJd = (year) => calendarToJd({ year, month: 1, day: 1 })
const TABLE1_YEARS_JD = TABLE1_YEARS.map(yearStartJd)
const TABLE2_YEARS_JD = TABLE2_YEARS.map(yearStartJd)

/** astronomy-engine을 쓰는 기간 */
export const ENGINE_YEARS = [1000, 3000]
const ENGINE_YEARS_JD = ENGINE_YEARS.map(yearStartJd)

const inRange = (jd, [from, to]) => jd >= from && jd <= to
const isPlanet = (id) => id in PLANET_TABLE1
const isEngineEra = (id, jdTT) => (isPlanet(id) || id === 'pluto') && inRange(jdTT, ENGINE_YEARS_JD)

// 소천체 궤도 요소 행을 객체로 한 번만 바꿔 둔다 (프레임마다 할당하지 않도록)
const SMALL_BODIES = Object.fromEntries(
  Object.entries(SMALL_BODY_ELEMENT_SETS).map(([id, { sets }]) => [
    id,
    sets.map(([epochJD, a, e, I, omega, Omega, M0, n]) => ({ epochJD, a, e, I, omega, Omega, M0, n })),
  ]),
)

/** 기준 시각이 jd에 가장 가까운 궤도 요소 (sets는 epochJD 오름차순) */
function nearestElementSet(sets, jd) {
  let lo = 0
  let hi = sets.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (sets[mid].epochJD <= jd) lo = mid
    else hi = mid
  }
  return Math.abs(sets[hi].epochJD - jd) < Math.abs(jd - sets[lo].epochJD) ? sets[hi] : sets[lo]
}

/**
 * 행성 위치를 JPL Standish 표로 계산한다. 교육용 설명과 먼 과거·미래에 쓴다.
 * @param {'auto'|'table1'|'table2'} table auto: 1800–2050년은 Table 1, 그 밖은 Table 2
 */
export function standishPlanetPosition(id, jdTT, table = 'auto', out = {}) {
  const useTable1 = table === 'table1' || (table === 'auto' && inRange(jdTT, TABLE1_YEARS_JD))
  const T = centuriesSinceJ2000(jdTT)
  if (useTable1) return standishPosition(PLANET_TABLE1[id], T, undefined, out)
  return standishPosition(PLANET_TABLE2[id], T, PLANET_TABLE2B[id], out)
}

/**
 * 행성의 JPL Standish 평균 궤도 요소. 정보 패널에서 케플러 계산 과정을 보여 줄 때 쓴다.
 * @param {'auto'|'table1'|'table2'} table auto: 1800–2050년은 Table 1, 그 밖은 Table 2
 */
export function standishPlanetElements(id, jdTT, table = 'auto') {
  const useTable1 = table === 'table1' || (table === 'auto' && inRange(jdTT, TABLE1_YEARS_JD))
  const T = centuriesSinceJ2000(jdTT)
  if (useTable1) return standishElements(PLANET_TABLE1[id], T)
  return standishElements(PLANET_TABLE2[id], T, PLANET_TABLE2B[id])
}

/** 천체의 태양 중심 J2000 황도 좌표, AU. 지구는 지구–달 질량중심 위치다 */
export function heliocentricPosition(id, jdTT, out = {}) {
  if (isMoon(id)) return moonHeliocentric(id, jdTT, out)
  if (isSpacecraft(id)) return spacecraftPosition(id, jdTT, out)
  if (isEngineEra(id, jdTT)) return engineHeliocentric(id, jdTT, out)
  if (isPlanet(id)) return standishPlanetPosition(id, jdTT, 'table2', out)
  if (id === 'pluto') return engineHeliocentric(id, jdTT, out)
  const sets = SMALL_BODIES[id]
  if (sets) return propagateMeanMotion(nearestElementSet(sets, jdTT), jdTT, out)
  throw new Error(`알 수 없는 천체: ${id}`)
}

const moonScratch = {}
const offsetScratch = {}

// 위성 = 모행성 + 모행성 중심 위치. 달의 모행성 위치는 지구–달 질량중심이므로 지구 중심으로 옮긴다.
function moonHeliocentric(id, jdTT, out) {
  const parent = moonParent(id)
  heliocentricPosition(parent, jdTT, out)
  const offset = moonOffset(id, jdTT, moonScratch)
  out.x += offset.x
  out.y += offset.y
  out.z += offset.z
  if (parent === 'earth') {
    const shift = earthOffsetFromBarycenter(jdTT, offset, offsetScratch)
    out.x += shift.x
    out.y += shift.y
    out.z += shift.z
  }
  return out
}

/**
 * 궤도선을 그릴 케플러 요소. 위치와 같은 근거로 계산하므로 천체가 궤도선 위에 정확히 놓인다.
 * astronomy-engine을 쓰는 기간에는 그 순간의 위치·속도로 구한 접촉 궤도다.
 * 위성은 모행성 중심 궤도 요소를 돌려준다 (a는 모행성 중심에서의 거리).
 * @returns {{a:number, e:number, I:number, omega:number, Omega:number, M:number, n?:number}}
 */
export function osculatingElements(id, jdTT) {
  if (isMoon(id)) return moonElements(id, jdTT)
  if (isSpacecraft(id)) return elementsFromState(spacecraftPosition(id, jdTT), spacecraftVelocity(id, jdTT))
  if (isEngineEra(id, jdTT) || id === 'pluto') {
    const { position, velocity } = engineHeliocentricState(id, jdTT)
    return elementsFromState(position, velocity)
  }
  if (isPlanet(id)) {
    return standishElements(PLANET_TABLE2[id], centuriesSinceJ2000(jdTT), PLANET_TABLE2B[id])
  }
  const sets = SMALL_BODIES[id]
  if (sets) {
    const el = nearestElementSet(sets, jdTT)
    return {
      a: el.a,
      e: el.e,
      I: el.I,
      omega: el.omega,
      Omega: el.Omega,
      M: el.M0 + el.n * (jdTT - el.epochJD),
      n: el.n,
    }
  }
  throw new Error(`알 수 없는 천체: ${id}`)
}

/**
 * 이 시각에 쓰는 계산 방식과 정확도 등급.
 * quality — good: 그 방식의 보장 범위 안, reduced: 정확도가 떨어짐, out-of-range: 보장 범위 밖
 * @returns {{method: string, quality: 'good'|'reduced'|'out-of-range'}}
 */
export function ephemerisSource(id, jdTT) {
  if (isMoon(id)) {
    return { method: 'astronomy-engine', quality: inRange(jdTT, ENGINE_YEARS_JD) ? 'good' : 'reduced' }
  }
  if (isSpacecraft(id)) {
    return { method: 'horizons-trajectory', quality: spacecraftActive(id, jdTT) ? 'good' : 'out-of-range' }
  }
  if (isEngineEra(id, jdTT)) return { method: 'astronomy-engine', quality: 'good' }
  if (id === 'pluto') return { method: 'astronomy-engine', quality: 'reduced' }
  if (isPlanet(id)) {
    return {
      method: 'standish-table2',
      quality: inRange(jdTT, TABLE2_YEARS_JD) ? 'reduced' : 'out-of-range',
    }
  }
  const sets = SMALL_BODIES[id]
  if (sets) {
    const covered = inRange(jdTT, [sets[0].epochJD, sets.at(-1).epochJD])
    return { method: 'osculating-elements', quality: covered ? 'good' : 'reduced' }
  }
  throw new Error(`알 수 없는 천체: ${id}`)
}
