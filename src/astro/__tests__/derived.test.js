import { describe, expect, it } from 'vitest'
import {
  aphelionAU,
  lightTimeSeconds,
  orbitalPeriodDays,
  perihelionAU,
  trueAnomalyFromEccentric,
  visVivaSpeedKmS,
} from '../derived.js'

describe('파생 값', () => {
  it('1 AU 원궤도의 공전 속도는 약 29.78 km/s다', () => {
    expect(visVivaSpeedKmS(1, 1)).toBeCloseTo(29.78, 2)
  })

  it('같은 궤도에서 근일점 속도가 원일점 속도보다 빠르다', () => {
    const a = 1.524
    const e = 0.0934
    expect(visVivaSpeedKmS(perihelionAU(a, e), a)).toBeGreaterThan(
      visVivaSpeedKmS(aphelionAU(a, e), a),
    )
  })

  it('케플러 제3법칙: 긴반지름이 4배면 주기는 8배다', () => {
    expect(orbitalPeriodDays(4) / orbitalPeriodDays(1)).toBeCloseTo(8, 10)
  })

  it('태양빛이 지구까지 오는 데 약 8분 19초 걸린다', () => {
    expect(lightTimeSeconds(1)).toBeCloseTo(499.005, 3)
  })

  it('원궤도에서는 진근점이각과 이심근점이각이 같다', () => {
    expect(trueAnomalyFromEccentric(1.1, 0)).toBeCloseTo(1.1, 12)
  })

  it('근일점(E = 0)과 원일점(E = π)에서는 진근점이각도 0과 π다', () => {
    expect(trueAnomalyFromEccentric(0, 0.5)).toBe(0)
    expect(trueAnomalyFromEccentric(Math.PI, 0.5)).toBeCloseTo(Math.PI, 12)
  })
})
