import { Seasons } from 'astronomy-engine'
import { describe, expect, it } from 'vitest'
import { heliocentricPosition } from '../ephemeris.js'
import { RAD } from '../math.js'
import { bodyOrientation, obliquityDeg, orientationFromIau, spinRateDegPerDay } from '../rotation.js'
import { calendarToJd, jdFromDate, jdToCalendar, utToTT } from '../time.js'

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const length = (v) => Math.sqrt(dot(v, v))

/** 태양 직하점(태양이 머리 위에 있는 지점)의 위도·경도(도) */
function subsolarPoint(jdUT) {
  const earth = heliocentricPosition('earth', utToTT(jdUT))
  const r = length(earth)
  const sun = { x: -earth.x / r, y: -earth.y / r, z: -earth.z / r }
  const { pole, meridian, east } = bodyOrientation('earth', jdUT)
  return {
    lat: Math.asin(dot(sun, pole)) * RAD,
    lon: Math.atan2(dot(sun, east), dot(sun, meridian)) * RAD,
  }
}

const seasons = Seasons(2026)

describe('지구의 자전축과 계절', () => {
  it('하지에 태양 직하점 위도는 약 +23.44도(북회귀선)다', () => {
    expect(subsolarPoint(jdFromDate(seasons.jun_solstice.date)).lat).toBeCloseTo(23.44, 1)
  })

  it('동지에 태양 직하점 위도는 약 -23.44도(남회귀선)다', () => {
    expect(subsolarPoint(jdFromDate(seasons.dec_solstice.date)).lat).toBeCloseTo(-23.44, 1)
  })

  it('춘분 날 12:00 UTC에 태양 직하점은 적도 위, 경도 0도에서 균시차만큼 동쪽에 있다', () => {
    const day = jdToCalendar(jdFromDate(seasons.mar_equinox.date))
    const noon = calendarToJd({ year: day.year, month: day.month, day: day.day, hour: 12 })
    const { lat, lon } = subsolarPoint(noon)
    expect(Math.abs(lat)).toBeLessThan(0.5)
    // 3월 20일 무렵 균시차는 약 -7.5분이라 태양이 그리니치를 12:07쯤 지난다 (동경 약 1.9도)
    expect(lon).toBeGreaterThan(0.5)
    expect(lon).toBeLessThan(3)
  })

  it('항성일은 23시간 56분 4초다', () => {
    const hours = (360 / spinRateDegPerDay('earth', calendarToJd({ year: 2026, month: 1, day: 1 }))) * 24
    expect(hours).toBeCloseTo(23.9345, 3)
  })
})

describe('행성의 자전축 기울기와 자전 방향', () => {
  const jd = calendarToJd({ year: 2026, month: 1, day: 1 })
  // NASA Planetary Fact Sheet의 궤도면 대비 자전축 기울기(도)
  const EXPECTED = {
    mercury: 0.03,
    venus: 177.36,
    earth: 23.44,
    mars: 25.19,
    jupiter: 3.13,
    saturn: 26.73,
    uranus: 97.77,
    neptune: 28.32,
  }

  it.each(Object.entries(EXPECTED))('%s의 기울기는 %d도다', (id, expected) => {
    expect(Math.abs(obliquityDeg(id, jd) - expected)).toBeLessThan(0.6)
  })

  it('명왕성은 약 120도 기울어 역자전한다', () => {
    // IAU 자전축과 현재 궤도면으로 계산하면 119.6도(흔히 인용되는 값). NASA 표의 122.53도와는 기준이 다르다
    expect(Math.abs(obliquityDeg('pluto', jd) - 119.6)).toBeLessThan(0.5)
  })

  it('금성과 천왕성은 역자전, 지구·화성·목성은 순행 자전이다', () => {
    for (const id of ['venus', 'uranus']) expect(obliquityDeg(id, jd)).toBeGreaterThan(90)
    for (const id of ['earth', 'mars', 'jupiter']) expect(obliquityDeg(id, jd)).toBeLessThan(90)
  })

  it('자전 주기가 알려진 값과 같다 (화성 24.62시간, 목성 9.925시간, 금성 243일)', () => {
    const hours = (id) => (360 / Math.abs(spinRateDegPerDay(id, jd))) * 24
    expect(hours('mars')).toBeCloseTo(24.623, 2)
    expect(hours('jupiter')).toBeCloseTo(9.925, 2)
    expect(hours('venus') / 24).toBeCloseTo(243.02, 0)
  })

  it('세레스와 자전 모델만 있는 왜소행성도 방향을 계산한다', () => {
    for (const id of ['ceres', 'eris', 'haumea', 'makemake']) {
      const { pole, meridian } = bodyOrientation(id, jd)
      expect(length(pole)).toBeCloseTo(1, 9)
      expect(dot(pole, meridian)).toBeCloseTo(0, 9)
    }
  })
})

describe('orientationFromIau', () => {
  it('자전축·본초자오선·동쪽이 서로 수직인 오른손 좌표계다', () => {
    const { pole, meridian, east } = orientationFromIau(40, 55, 123)
    expect(dot(pole, meridian)).toBeCloseTo(0, 12)
    expect(dot(pole, east)).toBeCloseTo(0, 12)
    const c = {
      x: meridian.y * east.z - meridian.z * east.y,
      y: meridian.z * east.x - meridian.x * east.z,
      z: meridian.x * east.y - meridian.y * east.x,
    }
    expect(dot(c, pole)).toBeCloseTo(1, 12)
  })
})
