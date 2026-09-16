import { describe, expect, it } from 'vitest'
import { arrivalDistance, easeInOutCubic, gotoDuration, logLerp } from '../gotoPath.js'

describe('자동 비행 경로', () => {
  it('이징은 0에서 시작해 1에서 끝나고 가운데는 0.5다', () => {
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(1)).toBe(1)
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 12)
    expect(easeInOutCubic(-1)).toBe(0)
    expect(easeInOutCubic(2)).toBe(1)
  })

  it('로그 보간의 중간값은 기하평균이다', () => {
    expect(logLerp(100, 1, 0)).toBeCloseTo(100, 12)
    expect(logLerp(100, 1, 1)).toBeCloseTo(1, 12)
    expect(logLerp(100, 1, 0.5)).toBeCloseTo(10, 12)
  })

  it('비행 시간은 1.5초 이상 6초 이하다', () => {
    expect(gotoDuration(1, 1)).toBe(1.5)
    expect(gotoDuration(1e9, 1e-9)).toBe(6)
    expect(gotoDuration(1000, 1)).toBeCloseTo(2.7, 12)
  })

  it('수성에서 해왕성까지(실제 스케일)도 6초 안에 도착한다', () => {
    const mercuryToNeptune = 30 // AU
    const neptuneRadiusAU = 24_622 / 149_597_870.7
    expect(gotoDuration(mercuryToNeptune, arrivalDistance(neptuneRadiusAU))).toBeLessThanOrEqual(6)
  })

  it('도착 거리는 반지름의 4배다', () => {
    expect(arrivalDistance(0.5)).toBe(2)
  })
})
