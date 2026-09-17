import { orbitalPlaneToEcliptic } from './kepler.js'
import { DEG, RAD } from './math.js'

/**
 * 궤도선을 그릴 점들.
 * - 타원: 이심근점이각 E를 고르게 나눈다. 평균근점이각 M으로 나누면 이심률이 큰 혜성은 근일점 부근 점이
 *   너무 드물어 궤도가 각지게 보인다.
 * - 쌍곡선: 태양에서 maxRadius(AU)까지의 구간만 쌍곡선 근점이각 H를 고르게 나눈다.
 * @param {{a:number, e:number, I:number, omega:number, Omega:number}} el
 * @returns {{points: {x,y,z}[], anomalies: number[], closed: boolean}} anomalies는 각 점의 평균근점이각(도)
 */
export function orbitSamples(el, segments, maxRadius = 60) {
  const omega = el.omega * DEG
  const I = el.I * DEG
  const Omega = el.Omega * DEG
  const points = []
  const anomalies = []

  if (el.e < 1) {
    const b = el.a * Math.sqrt(1 - el.e * el.e)
    for (let i = 0; i <= segments; i++) {
      const E = (i / segments) * 2 * Math.PI
      points.push(orbitalPlaneToEcliptic(el.a * (Math.cos(E) - el.e), b * Math.sin(E), omega, I, Omega))
      anomalies.push((E - el.e * Math.sin(E)) * RAD)
    }
    return { points, anomalies, closed: true }
  }

  const scale = Math.abs(el.a)
  const coshMax = Math.max((maxRadius / scale + 1) / el.e, 1)
  const Hmax = Math.acosh(coshMax)
  const b = scale * Math.sqrt(el.e * el.e - 1)
  for (let i = 0; i <= segments; i++) {
    const H = -Hmax + (2 * Hmax * i) / segments
    points.push(orbitalPlaneToEcliptic(scale * (el.e - Math.cosh(H)), b * Math.sinh(H), omega, I, Omega))
    anomalies.push((el.e * Math.sinh(H) - H) * RAD)
  }
  return { points, anomalies, closed: false }
}
