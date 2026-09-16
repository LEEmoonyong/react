import { describe, expect, it } from 'vitest'
import { calendarToJd, utToTT } from '../../../astro/time.js'
import { bodyStats, keplerSteps } from '../bodyStats.js'

const jdUT = calendarToJd({ year: 2026, month: 9, day: 17 })
const jdTT = utToTT(jdUT)

describe('bodyStats', () => {
  it('지구: 태양까지 약 1 AU, 공전 속도 약 30 km/s, 공전 주기 약 365일', () => {
    const s = bodyStats('earth', jdUT, jdTT)
    expect(s.sunDistanceAU).toBeGreaterThan(0.98)
    expect(s.sunDistanceAU).toBeLessThan(1.02)
    expect(s.speedKmS).toBeGreaterThan(29)
    expect(s.speedKmS).toBeLessThan(31)
    expect(s.periodDays).toBeCloseTo(365.25, 0)
    expect(s.earthDistanceAU).toBeNull()
    expect(s.rotationHours).toBeCloseTo(23.93, 1)
  })

  it('금성은 역자전이라 자전 주기가 음수다', () => {
    expect(bodyStats('venus', jdUT, jdTT).rotationHours).toBeLessThan(0)
  })

  it('태양빛은 해왕성까지 약 4시간 걸린다', () => {
    const hours = bodyStats('neptune', jdUT, jdTT).lightTimeFromSunSeconds / 3600
    expect(hours).toBeGreaterThan(4)
    expect(hours).toBeLessThan(4.3)
  })

  it('태양 정보에는 지구까지의 거리와 빛 도달 시간(약 8분 20초)이 있다', () => {
    const s = bodyStats('sun', jdUT, jdTT)
    expect(s.lightTimeToEarthSeconds).toBeGreaterThan(490)
    expect(s.lightTimeToEarthSeconds).toBeLessThan(510)
  })
})

describe('keplerSteps', () => {
  it('케플러 방정식을 만족하는 값을 준다', () => {
    const k = keplerSteps('mars', jdTT)
    const M = k.E - (k.e * Math.sin((k.E * Math.PI) / 180) * 180) / Math.PI
    expect(((M - k.M + 540) % 360) - 180).toBeCloseTo(0, 6)
  })

  it('행성은 평균 궤도 요소 계산과 정밀 위치의 차이가 작지만 0은 아니다', () => {
    const k = keplerSteps('jupiter', jdTT)
    expect(k.differenceArcsec).toBeGreaterThan(0)
    expect(k.differenceArcsec).toBeLessThan(700)
  })

  it('왜소행성은 화면 위치가 곧 케플러 계산이라 차이가 없다', () => {
    expect(keplerSteps('eris', jdTT).differenceArcsec).toBeLessThan(1e-6)
  })

  it('태양은 궤도가 없다', () => {
    expect(keplerSteps('sun', jdTT)).toBeNull()
  })
})
