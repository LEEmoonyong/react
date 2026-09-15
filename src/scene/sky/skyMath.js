import { eclipticToScene, equatorialToEcliptic, raDecToVector } from '../../astro/frames.js'

// 하늘(천구) 표현에 쓰는 순수 계산. 별·별자리·은하수는 모두 이 좌표 변환을 거쳐
// 행성과 같은 J2000 황도 → 씬 좌표계에 놓인다.

/** 카메라를 따라다니는 천구의 반지름 (씬 단위, 모든 천체보다 멀고 far보다 가깝게) */
export const SKY_RADIUS = 50_000

/** J2000 적경·적위(도) → 씬 좌표 */
export function raDecToScene(raDeg, decDeg, radius = 1, out = {}) {
  const v = raDecToVector(raDeg, decDeg, out)
  equatorialToEcliptic(v, v)
  eclipticToScene(v, v)
  v.x *= radius
  v.y *= radius
  v.z *= radius
  return v
}

/** B−V 색지수 → 표면 온도(K), Ballesteros(2012) 근사식 */
export function bvToTemperature(bv) {
  const x = Math.min(Math.max(bv, -0.4), 2.0)
  return 4600 * (1 / (0.92 * x + 1.7) + 1 / (0.92 * x + 0.62))
}

/** 온도(K) → RGB(0~1), Tanner Helland의 흑체 색 근사 */
export function temperatureToRgb(kelvin) {
  const t = Math.min(Math.max(kelvin, 1000), 40_000) / 100
  let r
  let g
  let b
  if (t <= 66) {
    r = 255
    g = 99.4708025861 * Math.log(t) - 161.1195681661
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307
  } else {
    r = 329.698727446 * (t - 60) ** -0.1332047592
    g = 288.1221695283 * (t - 60) ** -0.0755148492
    b = 255
  }
  const clamp = (v) => Math.min(Math.max(v, 0), 255) / 255
  return [clamp(r), clamp(g), clamp(b)]
}

/** 별의 표시 색. 원색 그대로는 너무 진해서 흰색 쪽으로 섞는다. 색지수가 없으면 태양과 비슷한 0.6 */
export function bvToRgb(bv, saturation = 0.55) {
  const [r, g, b] = temperatureToRgb(bvToTemperature(bv ?? 0.6))
  return [1 + (r - 1) * saturation, 1 + (g - 1) * saturation, 1 + (b - 1) * saturation]
}

/** 겉보기 등급 → 점 크기(CSS px). 밝을수록(등급이 작을수록) 크다 */
export function magnitudeToSize(mag) {
  return Math.min(Math.max(1.6 + 5 * 10 ** (-0.2 * (mag + 1.5)), 1.6), 7.5)
}

/** 겉보기 등급 → 불투명도 */
export function magnitudeToAlpha(mag) {
  return Math.min(Math.max(0.38 + 10 ** (-0.4 * (mag - 1.5)), 0.38), 1)
}

// 은하 좌표계 기준 방향 (J2000, IAU)
const GALACTIC_NORTH_POLE = [192.85948, 27.12825]
const GALACTIC_CENTER = [266.4051, -28.936175]

/** 씬 좌표계에서 은하 좌표축: center(l=0), east(l=90°), north(b=90°) */
export function galacticBasis() {
  const north = raDecToScene(...GALACTIC_NORTH_POLE)
  const center = raDecToScene(...GALACTIC_CENTER)
  const east = {
    x: north.y * center.z - north.z * center.y,
    y: north.z * center.x - north.x * center.z,
    z: north.x * center.y - north.y * center.x,
  }
  return { north, center, east }
}
