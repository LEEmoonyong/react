import { describe, expect, it } from 'vitest'
import { JD_J2000 } from '../constants.js'
import {
  JD_GREGORIAN_START,
  calendarToJd,
  centuriesSinceJ2000,
  dateFromJd,
  deltaTSeconds,
  jdFromDate,
  jdToCalendar,
  unixMsFromJd,
  utToTT,
} from '../time.js'

// Meeus, Astronomical Algorithms 7장 예제 (1582-10-15 이전은 율리우스력)
const MEEUS_CASES = [
  [{ year: 2000, month: 1, day: 1.5 }, 2451545.0],
  [{ year: 1999, month: 1, day: 1 }, 2451179.5],
  [{ year: 1987, month: 1, day: 27 }, 2446822.5],
  [{ year: 1987, month: 6, day: 19.5 }, 2446966.0],
  [{ year: 1988, month: 1, day: 27 }, 2447187.5],
  [{ year: 1988, month: 6, day: 19.5 }, 2447332.0],
  [{ year: 1900, month: 1, day: 1 }, 2415020.5],
  [{ year: 1600, month: 1, day: 1 }, 2305447.5],
  [{ year: 1600, month: 12, day: 31 }, 2305812.5],
  [{ year: 837, month: 4, day: 10.3 }, 2026871.8],
  [{ year: -123, month: 12, day: 31 }, 1676496.5],
  [{ year: -122, month: 1, day: 1 }, 1676497.5],
  [{ year: -1000, month: 7, day: 12.5 }, 1356001.0],
  [{ year: -1000, month: 2, day: 29 }, 1355866.5],
  [{ year: -1001, month: 8, day: 17.9 }, 1355671.4],
  [{ year: -4712, month: 1, day: 1.5 }, 0],
]

describe('calendarToJd / jdToCalendar', () => {
  it.each(MEEUS_CASES)('%o → JD %d', (date, jd) => {
    expect(calendarToJd(date)).toBeCloseTo(jd, 6)
  })

  it.each(MEEUS_CASES)('JD → %o 로 되돌아온다', (date, jd) => {
    const c = jdToCalendar(jd)
    expect([c.year, c.month, c.day]).toEqual([date.year, date.month, Math.floor(date.day)])
  })

  it('1582년 10월 4일(율리우스력) 다음 날이 10월 15일(그레고리력)이다', () => {
    const lastJulian = calendarToJd({ year: 1582, month: 10, day: 4 })
    const firstGregorian = calendarToJd({ year: 1582, month: 10, day: 15 })
    expect(firstGregorian - lastJulian).toBe(1)
    expect(firstGregorian).toBe(JD_GREGORIAN_START)
    expect(jdToCalendar(lastJulian)).toMatchObject({ month: 10, day: 4, calendar: 'julian' })
    expect(jdToCalendar(firstGregorian)).toMatchObject({ month: 10, day: 15, calendar: 'gregorian' })
  })

  it('서기 50년을 1950년으로 착각하지 않는다 (JS Date.UTC의 0–99년 함정)', () => {
    const jd = calendarToJd({ year: 50, month: 6, day: 1 }, 'gregorian')
    expect(jdToCalendar(jd, 'gregorian')).toMatchObject({ year: 50, month: 6, day: 1 })
    const date = dateFromJd(jd)
    expect([date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()]).toEqual([50, 6, 1])
  })

  it('시·분·초를 밀리초 단위로 되돌린다', () => {
    const jd = calendarToJd({ year: 2026, month: 9, day: 10, hour: 23, minute: 32, second: 15.25 })
    expect(jdToCalendar(jd)).toMatchObject({
      year: 2026,
      month: 9,
      day: 10,
      hour: 23,
      minute: 32,
      second: 15.25,
    })
  })

  it('자정 직전 반올림이 다음 날로 넘어간다', () => {
    const jd = calendarToJd({ year: 2026, month: 12, day: 31 }) + 1 - 1e-10
    expect(jdToCalendar(jd)).toMatchObject({ year: 2027, month: 1, day: 1, hour: 0 })
  })
})

describe('JS Date 변환', () => {
  it('2000-01-01 12:00 UTC는 JD 2451545.0이다', () => {
    expect(jdFromDate(new Date('2000-01-01T12:00:00Z'))).toBe(JD_J2000)
  })

  it('Unix 밀리초와 JD가 서로 되돌아온다', () => {
    const ms = Date.UTC(2026, 8, 10, 14, 32, 5, 123)
    expect(unixMsFromJd(jdFromDate(new Date(ms)))).toBeCloseTo(ms, 0)
  })
})

describe('ΔT와 TT', () => {
  it('2000년 ΔT는 약 64초다', () => {
    expect(deltaTSeconds(JD_J2000)).toBeGreaterThan(62)
    expect(deltaTSeconds(JD_J2000)).toBeLessThan(66)
  })

  it('현재(2026년) ΔT는 약 70초다', () => {
    const dt = deltaTSeconds(calendarToJd({ year: 2026, month: 9, day: 10 }))
    expect(dt).toBeGreaterThan(65)
    expect(dt).toBeLessThan(75)
  })

  it('서기 0년 ΔT는 약 3시간이다', () => {
    const dt = deltaTSeconds(calendarToJd({ year: 0, month: 1, day: 1 }))
    expect(dt / 3600).toBeGreaterThan(2.7)
    expect(dt / 3600).toBeLessThan(3.1)
  })

  it('utToTT는 ΔT만큼 더한다', () => {
    // JD ≈ 2.45×10⁶일에서 float64 해상도는 수십 마이크로초이므로 밀리초까지만 비교한다
    expect((utToTT(JD_J2000) - JD_J2000) * 86400).toBeCloseTo(deltaTSeconds(JD_J2000), 3)
  })

  it('J2000에서 36525일 뒤는 1세기다', () => {
    expect(centuriesSinceJ2000(JD_J2000 + 36525)).toBe(1)
  })
})
