import { GM_SUN_KM3_S2 } from './constants.js'
import { orbitalPeriodDays, trueAnomalyFromEccentric } from './derived.js'
import { equatorialToEcliptic } from './frames.js'
import { solveKepler } from './kepler.js'
import { DEG, TAU } from './math.js'

// 외계행성 궤도 계산. 태양계와 같은 케플러 엔진(solveKepler, 케플러 제3법칙)을 쓴다.
//
// 궤도 방향은 관측자(지구) 기준 하늘 좌표로 놓는다 (Winn 2010의 식):
//   X = 하늘의 북쪽, Y = 하늘의 동쪽, Z = 주인 별에서 지구 쪽
//   X = r·cos(ω+f),  Y = r·sin(ω+f)·cos i,  Z = r·sin(ω+f)·sin i      (승교점 경도 Ω는 알 수 없어 0으로 둔다)
// 식 현상(통과)은 ω + f = 90°에서 일어난다: 행성이 별과 지구 사이에 온다.
// 기울기 i가 90°에 가까운 통과 행성은 지구 쪽에서 보면 궤도가 옆으로 누워 보인다.

/** 행성 행(exoplanets.json의 planetFields 순서) → 행성 객체 */
export function parsePlanet(row, system) {
  const [letter, name, periodDays, aAU, e, inclinationDeg, omegaDeg, transitMidBJD, radiusEarth, massEarth, massKind, eqTempK, discoveryYear, discoveryMethod, transiting] = row
  const semiMajor = aAU ?? (system.mass ? semiMajorAxisFromPeriod(periodDays, system.mass) : null)
  return {
    key: `planet:${system.id}:${letter}`,
    systemId: system.id,
    letter,
    archiveName: name,
    periodDays,
    aAU: semiMajor,
    aDerived: aAU === null && semiMajor !== null,
    e: e ?? 0,
    inclinationDeg,
    omegaDeg: omegaDeg ?? 90,
    transitMidBJD,
    radiusEarth: radiusEarth ?? estimateRadiusEarth(massEarth),
    radiusEstimated: radiusEarth === null,
    massEarth,
    massKind,
    eqTempK,
    discoveryYear,
    discoveryMethod,
    transiting,
  }
}

/** 케플러 제3법칙: 긴반지름(AU)·별 질량(태양 = 1) → 공전 주기(일) */
export const keplerPeriodDays = (aAU, starMassSolar) => orbitalPeriodDays(aAU, GM_SUN_KM3_S2 * starMassSolar)

/** 케플러 제3법칙 역산: 공전 주기(일)·별 질량 → 긴반지름(AU) */
export const semiMajorAxisFromPeriod = (periodDays, starMassSolar) => Math.cbrt(starMassSolar * (periodDays / 365.256_363) ** 2)

/** 질량만 알 때 반지름 어림 (Chen & Kipping 2017의 질량–반지름 관계를 단순화) */
export function estimateRadiusEarth(massEarth) {
  if (!massEarth) return null
  if (massEarth < 2) return massEarth ** 0.28
  if (massEarth < 130) return 0.8 * massEarth ** 0.59
  return 11.5
}

/** 통과 순간(ω + f = 90°)의 평균근점이각(라디안) */
export function meanAnomalyAtTransit(e, omegaDeg) {
  const f = (90 - omegaDeg) * DEG
  const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(f / 2), Math.sqrt(1 + e) * Math.cos(f / 2))
  return E - e * Math.sin(E)
}

/**
 * 시각 jdTT의 행성 위치, 주인 별 기준 하늘 좌표(AU) {x: 북, y: 동, z: 지구 쪽}.
 * 통과 시각이 없으면 J2000에 근점을 지난 것으로 둔다(위상 미상).
 */
export function planetSkyPosition(planet, jdTT, out = {}) {
  const { e, periodDays } = planet
  const reference = planet.transitMidBJD ?? 2_451_545
  const M0 = planet.transitMidBJD ? meanAnomalyAtTransit(e, planet.omegaDeg) : 0
  const M = M0 + (TAU * (jdTT - reference)) / periodDays
  return planetSkyPositionAtEccentric(planet, solveKepler(((M % TAU) + TAU) % TAU, e), out)
}

/** 이심근점이각 E(라디안)의 궤도 위 점, 하늘 좌표(AU). 궤도선을 그릴 때도 쓴다 */
export function planetSkyPositionAtEccentric(planet, E, out = {}) {
  const { aAU: a, e } = planet
  const f = trueAnomalyFromEccentric(E, e)
  const r = a * (1 - e * Math.cos(E))
  return orbitPlanePoint(r, planet.omegaDeg * DEG + f, planet.inclinationDeg ?? 90, out)
}

/** 궤도면에서 승교점부터 각 u(라디안)·거리 r인 점 → 하늘 좌표 (Ω = 0) */
export function orbitPlanePoint(r, u, inclinationDeg, out = {}) {
  const i = inclinationDeg * DEG
  out.x = r * Math.cos(u)
  out.y = r * Math.sin(u) * Math.cos(i)
  out.z = r * Math.sin(u) * Math.sin(i)
  return out
}

// 천구 북극의 J2000 황도 좌표
const CELESTIAL_POLE = equatorialToEcliptic({ x: 0, y: 0, z: 1 })

/** 주인 별의 황도 위치(AU) → 하늘 좌표 축(황도 단위 벡터) {north, east, toward} */
export function skyBasis(hostEcliptic) {
  const d = Math.hypot(hostEcliptic.x, hostEcliptic.y, hostEcliptic.z)
  const s = { x: hostEcliptic.x / d, y: hostEcliptic.y / d, z: hostEcliptic.z / d } // 지구에서 별 쪽
  const toward = { x: -s.x, y: -s.y, z: -s.z }
  const p = CELESTIAL_POLE
  // 동쪽 = 천구 북극 × 시선 방향
  let east = { x: p.y * s.z - p.z * s.y, y: p.z * s.x - p.x * s.z, z: p.x * s.y - p.y * s.x }
  const el = Math.hypot(east.x, east.y, east.z)
  east = { x: east.x / el, y: east.y / el, z: east.z / el }
  // 북쪽 = 시선 방향 × 동쪽
  const north = { x: s.y * east.z - s.z * east.y, y: s.z * east.x - s.x * east.z, z: s.x * east.y - s.y * east.x }
  return { north, east, toward }
}

/** 하늘 좌표 → 황도 좌표 방향 성분 */
export function skyToEcliptic(sky, basis, out = {}) {
  const { north: n, east: e, toward: t } = basis
  out.x = sky.x * n.x + sky.y * e.x + sky.z * t.x
  out.y = sky.x * n.y + sky.y * e.y + sky.z * t.y
  out.z = sky.x * n.z + sky.y * e.z + sky.z * t.z
  return out
}

/**
 * 생명 가능 지대(보수적): Kopparapu 외 2014, 지구 질량 행성의 폭주 온실(안쪽)·최대 온실(바깥쪽) 한계.
 * 별 온도 2,600–7,200 K 범위의 식이라 그 밖은 끝값으로 둔다.
 * @returns {{inner:number, outer:number}} AU
 */
export function habitableZone(luminositySolar, teffK = 5780) {
  const t = Math.min(Math.max(teffK, 2600), 7200) - 5780
  const flux = ([s, a, b, c, d]) => s + a * t + b * t ** 2 + c * t ** 3 + d * t ** 4
  const inner = flux([1.0385, 1.2456e-4, 1.4612e-8, -7.6345e-12, -1.7511e-15])
  const outer = flux([0.3507, 5.9578e-5, 1.6707e-9, -3.0058e-12, -5.1925e-16])
  return { inner: Math.sqrt(luminositySolar / inner), outer: Math.sqrt(luminositySolar / outer) }
}

/** 반지름(지구 = 1)으로 나눈 행성 종류 */
export function planetKind(radiusEarth) {
  if (radiusEarth === null || radiusEarth === undefined) return { id: 'unknown', name: '크기 미상', color: '#b8b8b8' }
  if (radiusEarth < 1.6) return { id: 'rocky', name: '암석 행성', color: '#c9a27a' }
  if (radiusEarth < 4) return { id: 'subNeptune', name: '슈퍼지구·미니 해왕성', color: '#7fc4c9' }
  if (radiusEarth < 8) return { id: 'neptune', name: '해왕성형', color: '#6f9be6' }
  return { id: 'giant', name: '거대 가스 행성', color: '#e0b27a' }
}

/** 긴반지름이 생명 가능 지대의 어디에 있는지: 'inside' | 'hot'(안쪽) | 'cold'(바깥쪽) | null(모름) */
export function habitableZoneStatus(aAU, zone) {
  if (!zone || !aAU) return null
  if (aAU < zone.inner) return 'hot'
  if (aAU > zone.outer) return 'cold'
  return 'inside'
}

/** 발견 방법 (NASA Exoplanet Archive 표기) → 한국어 */
export const DISCOVERY_METHOD_KO = {
  Transit: '통과 관측 (별빛이 살짝 어두워짐)',
  'Radial Velocity': '시선 속도 (별이 흔들림)',
  Imaging: '직접 촬영',
  Microlensing: '미세 중력 렌즈',
  Astrometry: '위치 측정 (별이 흔들림)',
  'Transit Timing Variations': '통과 시각 변화',
  'Eclipse Timing Variations': '식 시각 변화',
  'Pulsar Timing': '펄서 신호 시각',
  'Pulsation Timing Variations': '맥동 시각 변화',
  'Orbital Brightness Modulation': '공전에 따른 밝기 변화',
  'Disk Kinematics': '원반 가스의 움직임',
}
