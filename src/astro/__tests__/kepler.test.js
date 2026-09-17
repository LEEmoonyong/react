import { describe, expect, it } from 'vitest'
import { PLANET_TABLE1 } from '../../data/planetElements.js'
import {
  elementsAt,
  positionFromElements,
  propagateMeanMotion,
  solveKepler,
  solveKeplerHyperbolic,
  standishPosition,
} from '../kepler.js'
import { length } from '../math.js'

describe('solveKepler', () => {
  const eccentricities = [0, 0.01, 0.2, 0.5, 0.8, 0.9, 0.97, 0.99]
  const anomalies = Array.from({ length: 73 }, (_, i) => -Math.PI + (i * 2 * Math.PI) / 72)

  it.each(eccentricities)('e = %d 에서 모든 M에 대해 E − e·sin E = M 을 만족한다', (e) => {
    for (const M of anomalies) {
      const E = solveKepler(M, e)
      expect(Math.abs(E - e * Math.sin(E) - M)).toBeLessThan(1e-11)
    }
  })

  it('원궤도(e = 0)에서는 E = M 이다', () => {
    expect(solveKepler(1.234, 0)).toBeCloseTo(1.234, 14)
  })
})

describe('positionFromElements', () => {
  const base = { a: 2, e: 0, I: 0, omega: 0, Omega: 0, M: 0 }

  it('원궤도에서 M = 90°이면 +y 방향에 있다', () => {
    const p = positionFromElements({ ...base, M: 90 })
    expect(p.x).toBeCloseTo(0, 12)
    expect(p.y).toBeCloseTo(2, 12)
    expect(p.z).toBeCloseTo(0, 12)
  })

  it('M = 0이면 근일점(거리 a(1 − e), 방향 ω + Ω)에 있다', () => {
    const p = positionFromElements({ ...base, e: 0.3, omega: 40, Omega: 20 })
    expect(length(p)).toBeCloseTo(2 * 0.7, 12)
    expect((Math.atan2(p.y, p.x) * 180) / Math.PI).toBeCloseTo(60, 10)
  })

  it('M = 180°이면 원일점(거리 a(1 + e))에 있다', () => {
    const p = positionFromElements({ ...base, e: 0.3, M: 180 })
    expect(length(p)).toBeCloseTo(2 * 1.3, 12)
  })

  it('경사 90°, ω = 90°이면 황도면 위(+z)로 올라간다', () => {
    const p = positionFromElements({ ...base, I: 90, omega: 90 })
    expect(p.z).toBeCloseTo(2, 12)
  })
})

describe('Standish 표 계산', () => {
  it('elementsAt은 [값, 세기당 변화율]을 T에 맞춰 더한다', () => {
    const el = elementsAt(PLANET_TABLE1.earth, 1)
    expect(el.L).toBeCloseTo(100.46457166 + 35999.37244981, 8)
  })

  it('J2000(1월 1일)에 지구는 근일점 근처, 약 0.9833 AU에 있다', () => {
    expect(length(standishPosition(PLANET_TABLE1.earth, 0))).toBeCloseTo(0.9833, 3)
  })
})

describe('propagateMeanMotion', () => {
  const el = { epochJD: 2461200.5, a: 3, e: 0.1, I: 5, omega: 30, Omega: 60, M0: 100, n: 0.2 }

  it('기준 시각에서는 M0의 위치와 같다', () => {
    const p = propagateMeanMotion(el, el.epochJD)
    const q = positionFromElements({ ...el, M: el.M0 })
    expect(p).toEqual(q)
  })

  it('한 주기(360/n일) 뒤에 같은 위치로 돌아온다', () => {
    const p = propagateMeanMotion(el, el.epochJD)
    const q = propagateMeanMotion(el, el.epochJD + 360 / el.n)
    expect(q.x).toBeCloseTo(p.x, 9)
    expect(q.y).toBeCloseTo(p.y, 9)
    expect(q.z).toBeCloseTo(p.z, 9)
  })
})

describe('쌍곡선 궤도', () => {
  it('solveKeplerHyperbolic은 e·sinh H − H = M 을 만족한다 (M이 아주 커도)', () => {
    for (const e of [1.001, 1.2, 3, 10]) {
      for (const M of [-5000, -3, -0.1, 0, 0.01, 2, 80, 1e5]) {
        const H = solveKeplerHyperbolic(M, e)
        expect(e * Math.sinh(H) - H).toBeCloseTo(M, 6)
      }
    }
  })

  it('M = 0이면 근일점 거리 q = |a|(e − 1)에 있다', () => {
    const el = { a: -1.2735, e: 1.2011, I: 122.7, omega: 241.8, Omega: 24.6, M: 0 }
    const p = positionFromElements(el)
    expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(1.2735 * 0.2011, 10)
  })

  it('M이 커지면 태양에서 계속 멀어지고 되돌아오지 않는다', () => {
    const el = { a: -1.2735, e: 1.2011, I: 122.7, omega: 241.8, Omega: 24.6 }
    let previous = 0
    for (const M of [0, 50, 500, 5000, 50000]) {
      const p = positionFromElements({ ...el, M })
      const r = Math.hypot(p.x, p.y, p.z)
      expect(r).toBeGreaterThan(previous)
      previous = r
    }
  })
})
