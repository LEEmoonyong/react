import { describe, expect, it } from 'vitest'
import { positionFromElements } from '../kepler.js'
import { orbitSamples } from '../orbitSamples.js'

const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)
const radius = (p) => Math.hypot(p.x, p.y, p.z)

describe('orbitSamples', () => {
  const halley = { a: 17.83, e: 0.9671, I: 162.26, omega: 111.33, Omega: 58.42 }

  it('타원: 각 점이 그 점의 평균근점이각으로 계산한 위치와 같다 (천체가 궤도선 위에 놓인다)', () => {
    const { points, anomalies, closed } = orbitSamples(halley, 64)
    expect(closed).toBe(true)
    points.forEach((p, i) => {
      expect(distance(p, positionFromElements({ ...halley, M: anomalies[i] }))).toBeLessThan(1e-9)
    })
    expect(distance(points[0], points.at(-1))).toBeLessThan(1e-9)
  })

  it('타원: 이심률이 커도 근일점 부근이 촘촘하다 (이웃한 점 사이 거리가 근일점 거리보다 작다)', () => {
    const { points } = orbitSamples(halley, 512)
    const q = halley.a * (1 - halley.e)
    const nearPerihelion = points.slice(0, 4).concat(points.slice(-4))
    for (let i = 1; i < nearPerihelion.length / 2; i++) {
      expect(distance(nearPerihelion[i], nearPerihelion[i - 1])).toBeLessThan(q)
    }
  })

  it('쌍곡선: 태양에서 maxRadius까지만 그리고, 평균근점이각이 한 방향으로 늘어난다', () => {
    const oumuamua = { a: -1.2735, e: 1.2011, I: 122.7, omega: 241.8, Omega: 24.6 }
    const { points, anomalies, closed } = orbitSamples(oumuamua, 128, 30)
    expect(closed).toBe(false)
    expect(radius(points[0])).toBeCloseTo(30, 6)
    expect(radius(points.at(-1))).toBeCloseTo(30, 6)
    for (let i = 1; i < anomalies.length; i++) expect(anomalies[i]).toBeGreaterThan(anomalies[i - 1])
    points.forEach((p, i) => {
      expect(distance(p, positionFromElements({ ...oumuamua, M: anomalies[i] }))).toBeLessThan(1e-9)
    })
  })
})
