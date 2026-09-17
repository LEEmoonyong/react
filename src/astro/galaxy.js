import { eclipticToEquatorial, equatorialToEcliptic, toSpherical } from './frames.js'
import { DEG } from './math.js'
import { LIGHT_YEAR_AU, PARSEC_AU } from './stars.js'

// 우리 은하: 은하 좌표 변환과 개략 구조 모형(막대·팽대부·원반·나선팔).
//
// 은하 좌표(IAU 1958, J2000 값은 Hipparcos 목록 1권 §1.5.3):
//   x축 = 은하 중심 방향(l = 0°), y축 = 은하 회전 방향(l = 90°), z축 = 은하 북극(b = 90°)
// 은하 중심 좌표(kpc)는 같은 축을 쓰고 원점만 은하 중심으로 옮긴다. 태양은 (−R₀, 0, +z☉)에 있다.

export const KPC_AU = PARSEC_AU * 1000
export const KPC_LY = KPC_AU / LIGHT_YEAR_AU

/** 태양–은하 중심 거리 R₀ (Reid et al. 2019, 메이저 시차) */
export const SUN_GALACTOCENTRIC_KPC = 8.15
/** 은하면 위 태양의 높이 (Bennett & Bovy 2019) */
export const SUN_HEIGHT_KPC = 0.0208
/** 태양 위치의 원운동 속도 Θ₀ (Reid et al. 2019) */
export const SUN_CIRCULAR_SPEED_KMS = 236
/** 별 원반의 반지름 (지름 약 10만 광년) */
export const GALAXY_RADIUS_KPC = 15
/** 은하 중심 블랙홀 궁수자리 A*의 질량 (GRAVITY 2022) */
export const SGR_A_STAR_MASS_SOLAR = 4.3e6
/** 막대의 방향: 태양–은하 중심 선에서 은경이 양수인 쪽으로 기운 각 (Wegg et al. 2015) */
export const BAR_ANGLE_DEG = 27
export const BAR_HALF_LENGTH_KPC = 4.5

// J2000 적도 → 은하 (행 벡터)
const EQ_TO_GAL = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
]

export function equatorialToGalactic(v, out = {}) {
  const { x, y, z } = v
  const [a, b, c] = EQ_TO_GAL
  out.x = a[0] * x + a[1] * y + a[2] * z
  out.y = b[0] * x + b[1] * y + b[2] * z
  out.z = c[0] * x + c[1] * y + c[2] * z
  return out
}

export function galacticToEquatorial(v, out = {}) {
  const { x, y, z } = v
  const [a, b, c] = EQ_TO_GAL
  out.x = a[0] * x + b[0] * y + c[0] * z
  out.y = a[1] * x + b[1] * y + c[1] * z
  out.z = a[2] * x + b[2] * y + c[2] * z
  return out
}

/** J2000 황도 좌표 → 은하 좌표 */
export const eclipticToGalactic = (v, out = {}) => equatorialToGalactic(eclipticToEquatorial(v, out), out)

/** 은하 좌표 → J2000 황도 좌표 */
export const galacticToEcliptic = (v, out = {}) => equatorialToEcliptic(galacticToEquatorial(v, out), out)

/** 황도 좌표 벡터 → 은경 l(0–360°)·은위 b(도) */
export function galacticLonLat(eclipticVector) {
  const { lon, lat } = toSpherical(eclipticToGalactic(eclipticVector))
  return { l: lon, b: lat }
}

/** 은경·은위(도) → 은하 좌표 단위 벡터 */
export function galacticVector(lDeg, bDeg, out = {}) {
  const l = lDeg * DEG
  const b = bDeg * DEG
  out.x = Math.cos(b) * Math.cos(l)
  out.y = Math.cos(b) * Math.sin(l)
  out.z = Math.sin(b)
  return out
}

/** 은하 중심 좌표(kpc) → 태양 중심 은하 좌표(kpc) */
export function galactocentricToHelio(p, out = {}) {
  out.x = p.x + SUN_GALACTOCENTRIC_KPC
  out.y = p.y
  out.z = p.z - SUN_HEIGHT_KPC
  return out
}

/** 은하 중심 좌표(kpc) → 태양 중심 J2000 황도 좌표(AU) */
export function galactocentricToEclipticAU(p, out = {}) {
  galactocentricToHelio(p, out)
  out.x *= KPC_AU
  out.y *= KPC_AU
  out.z *= KPC_AU
  return galacticToEcliptic(out, out)
}

/** 은하 중심(궁수자리 A*)의 태양 중심 J2000 황도 좌표(AU) */
export const galacticCenterEclipticAU = () => galactocentricToEclipticAU({ x: 0, y: 0, z: 0 })

// ─── 나선팔 ───
// 로그 나선: ln(R / R꺾임) = −(β − β꺾임)·tan ψ  (Reid et al. 2014·2019와 같은 꼴)
// β는 은하 중심에서 본 방위각으로 태양 쪽이 0°, 은하 회전 방향으로 커진다. 팔은 회전 반대쪽으로 끌리며 바깥으로 뻗는다.
// 네 팔이 같은 기울기(12.5°)로 은하를 감으면 태양–은하 중심 선을 지나는 반지름이 1.42배씩 벌어지고,
// 한 바퀴(4.0배) 돌아 같은 팔로 이어진다: 노르마(3.5) → 방패-남십자(4.95) → 궁수-용골(7.0) → 페르세우스(9.9) → 바깥 팔(14.0).
// 은하 반대편은 관측이 어려워 이 모양은 대칭을 가정한 개략도다.

export const SPIRAL_ARMS = [
  { id: 'scutumCentaurus', name: '방패-남십자 팔', crossingKpc: 4.95, pitchDeg: 12.5, widthKpc: 0.4, weight: 1.0, rangeKpc: [3.2, 16] },
  { id: 'perseus', name: '페르세우스 팔', crossingKpc: 9.9, pitchDeg: 12.5, widthKpc: 0.45, weight: 1.0, rangeKpc: [3.2, 16] },
  { id: 'sagittariusCarina', name: '궁수-용골 팔', crossingKpc: 7.0, pitchDeg: 12.5, widthKpc: 0.35, weight: 0.55, rangeKpc: [4.0, 13] },
  { id: 'normaOuter', name: '노르마 팔 · 바깥 팔', crossingKpc: 3.5, pitchDeg: 12.5, widthKpc: 0.35, weight: 0.55, rangeKpc: [3.3, 15] },
]

/** 태양이 들어 있는 짧은 가지 (국부 팔, 오리온 팔). Reid et al. 2019의 기울기 11.4° */
export const LOCAL_ARM = {
  id: 'local',
  name: '오리온 팔 (국부 팔)',
  crossingKpc: 8.3,
  pitchDeg: 11.4,
  widthKpc: 0.3,
  weight: 0.18,
  betaRangeDeg: [-35, 40],
}

/** 나선팔에서 방위각 β(라디안)의 반지름(kpc) */
export const armRadius = (arm, beta) => arm.crossingKpc * Math.exp(-beta * Math.tan(arm.pitchDeg * DEG))

/** 나선팔에서 반지름 R(kpc)의 방위각 β(라디안) */
export const armBeta = (arm, radius) => -Math.log(radius / arm.crossingKpc) / Math.tan(arm.pitchDeg * DEG)

/** 방위각 β·반지름 R → 은하 중심 좌표(kpc). β = 0이 태양 쪽 */
export function polarToGalactocentric(radius, beta, z = 0, out = {}) {
  out.x = -radius * Math.cos(beta)
  out.y = radius * Math.sin(beta)
  out.z = z
  return out
}

/** 태양에서 본 은경(도, 0–360) — 은하 중심 좌표 점 */
export function longitudeFromSun(p) {
  const l = Math.atan2(p.y, p.x + SUN_GALACTOCENTRIC_KPC) / DEG
  return (l + 360) % 360
}

/** 은하년: 태양이 은하 중심을 한 바퀴 도는 시간(년) */
export function galacticYearYears() {
  const circumferenceKm = 2 * Math.PI * SUN_GALACTOCENTRIC_KPC * KPC_AU * 149_597_870.7
  return circumferenceKm / SUN_CIRCULAR_SPEED_KMS / (365.25 * 86_400)
}
