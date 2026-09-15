import { describe, expect, it } from 'vitest'
import { calendarToJd } from '../../../astro/time.js'
import { formatClock, formatOffset, formatYear, zonedInputToJd } from '../formatDateTime.js'

describe('formatClock', () => {
  it('선택한 시간대로 보여 준다', () => {
    const jd = calendarToJd({ year: 2026, month: 9, day: 14, hour: 12, minute: 30 })
    expect(formatClock(jd, 'Asia/Seoul')).toMatchObject({
      year: 2026,
      month: 9,
      day: 14,
      timeText: '21:30',
      meridiem: '오후',
    })
    expect(formatClock(jd, 'UTC')).toMatchObject({ timeText: '12:30', meridiem: '오후' })
  })

  it('날짜가 넘어가는 시간대 변환도 맞는다', () => {
    const jd = calendarToJd({ year: 2026, month: 9, day: 14, hour: 20 })
    expect(formatClock(jd, 'Asia/Seoul')).toMatchObject({
      day: 15,
      timeText: '05:00',
      meridiem: '오전',
    })
  })

  it('1582년 이전은 율리우스력과 UTC로 보여 준다', () => {
    const jd = calendarToJd({ year: 1000, month: 3, day: 15, hour: 6 })
    expect(formatClock(jd, 'Asia/Seoul')).toMatchObject({
      year: 1000,
      month: 3,
      day: 15,
      timeText: '06:00',
      calendar: 'julian',
    })
  })

  it('기원전 연도를 한국어로 표시한다', () => {
    expect(formatYear(0)).toBe('기원전 1')
    expect(formatYear(-499)).toBe('기원전 500')
    expect(formatYear(2026)).toBe('2026')
  })
})

describe('formatOffset', () => {
  it('현재와 거의 같으면 현재 시각이라고 한다', () => {
    expect(formatOffset(0)).toBe('현재 시각')
  })

  it('앞뒤를 구분한다', () => {
    expect(formatOffset(3 + 2 / 24)).toBe('현재보다 3일 2시간 뒤')
    expect(formatOffset(-(3 + 2 / 24))).toBe('현재보다 3일 2시간 전')
  })

  it('1년이 넘으면 년 단위로 말한다', () => {
    expect(formatOffset(400)).toBe('현재보다 1.1년 뒤')
    expect(formatOffset(-36_525)).toBe('현재보다 100년 전')
  })

  it('하루가 안 되면 시간과 분으로 말한다', () => {
    expect(formatOffset(2 / 24)).toBe('현재보다 2시간 0분 뒤')
    expect(formatOffset(5 / 1440)).toBe('현재보다 5분 뒤')
  })
})

describe('zonedInputToJd', () => {
  it('입력한 지역 시각을 다시 읽으면 같은 값이 나온다', () => {
    const parts = { year: 2026, month: 9, day: 14, hour: 21, minute: 38 }
    const jd = zonedInputToJd(parts, 'Asia/Seoul')
    expect(formatClock(jd, 'Asia/Seoul')).toMatchObject({ ...parts, timeText: '21:38' })
  })

  it('시간대가 다르면 다른 시각을 가리킨다', () => {
    const parts = { year: 2026, month: 9, day: 14, hour: 12, minute: 0 }
    const seoul = zonedInputToJd(parts, 'Asia/Seoul')
    const utc = zonedInputToJd(parts, 'UTC')
    expect((utc - seoul) * 24).toBeCloseTo(9, 9)
  })

  it('서머타임이 있는 시간대도 왕복한다', () => {
    const summer = { year: 2026, month: 7, day: 1, hour: 9, minute: 0 }
    const winter = { year: 2026, month: 1, day: 1, hour: 9, minute: 0 }
    expect(formatClock(zonedInputToJd(summer, 'America/New_York'), 'America/New_York')).toMatchObject(summer)
    expect(formatClock(zonedInputToJd(winter, 'America/New_York'), 'America/New_York')).toMatchObject(winter)
  })

  it('1582년 이전은 시간대 없이 율리우스력으로 읽는다', () => {
    const parts = { year: 1000, month: 3, day: 15, hour: 6, minute: 0 }
    expect(zonedInputToJd(parts, 'Asia/Seoul')).toBe(calendarToJd(parts))
  })
})
