import { describe, expect, it } from 'vitest'
import { calendarToJd } from '../../../astro/time.js'
import { OBSERVER_SITES } from '../../../data/observerSites.js'
import { dayReport, formatAzimuth, localDayStart, visiblePlanets } from '../groundReport.js'

const site = (id) => OBSERVER_SITES.find((s) => s.id === id)
// 2026-06-21 12:00 KST
const noonKst = calendarToJd({ year: 2026, month: 6, day: 21, hour: 3 })

describe('지표면 관측 안내', () => {
  it('서울 하지: 일출 05:11, 일몰 19:57 (한국천문연구원과 같음), 시민박명 04:40 / 20:28', () => {
    const report = dayReport(site('seoul'), noonKst)
    expect(report.sun.rise).toBe('05:11')
    expect(report.sun.set).toBe('19:57')
    expect(report.sun.civilMorning).toBe('04:40')
    expect(report.sun.civilEvening).toBe('20:28')
    expect(report.sun.polar).toBeNull()
  })

  it('현지 날짜 기준이다: 한국 시각 새벽 1시(UTC로는 전날)에도 그날의 일출을 준다', () => {
    const earlyMorningKst = calendarToJd({ year: 2026, month: 6, day: 20, hour: 16 }) // 6/21 01:00 KST
    expect(dayReport(site('seoul'), earlyMorningKst).sun.rise).toBe('05:11')
    expect(localDayStart(earlyMorningKst, 'Asia/Seoul')).toBeCloseTo(calendarToJd({ year: 2026, month: 6, day: 20, hour: 15 }), 9)
  })

  it('북극점 하지에는 해가 지지 않고, 남극점에서는 뜨지 않는다', () => {
    expect(dayReport(site('northPole'), noonKst).sun.polar).toBe('up')
    expect(dayReport(site('southPole'), noonKst).sun.polar).toBe('down')
  })

  it('떠 있는 행성만 고도 높은 순으로 준다', () => {
    const planets = visiblePlanets(site('seoul'), noonKst)
    for (let i = 1; i < planets.length; i++) expect(planets[i - 1].altitude).toBeGreaterThanOrEqual(planets[i].altitude)
    expect(planets.every((p) => p.altitude > 0)).toBe(true)
  })

  it('방위각 이름', () => {
    expect(formatAzimuth(0)).toBe('북 0°')
    expect(formatAzimuth(92)).toBe('동 92°')
    expect(formatAzimuth(225)).toBe('남서 225°')
    expect(formatAzimuth(359)).toBe('북 359°')
  })
})
