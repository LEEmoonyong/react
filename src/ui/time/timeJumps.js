import { Seasons } from 'astronomy-engine'
import { calendarToJd, jdFromDate, jdToCalendar } from '../../astro/time.js'

// 날짜·시각 설정 창의 빠른 이동 계산

function daysInMonth(year, month) {
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 }
  return calendarToJd({ ...next, day: 1 }) - calendarToJd({ year, month, day: 1 })
}

/** 달력 기준으로 연·월·일·시를 더한다 (1월 31일 + 1개월 = 2월 말일) */
export function addCalendar(jd, { years = 0, months = 0, days = 0, hours = 0 }) {
  if (days || hours) return jd + days + hours / 24
  const c = jdToCalendar(jd)
  let year = c.year + years
  let month = c.month + months
  while (month > 12) {
    month -= 12
    year += 1
  }
  while (month < 1) {
    month += 12
    year -= 1
  }
  return calendarToJd({
    year,
    month,
    day: Math.min(c.day, daysInMonth(year, month)),
    hour: c.hour,
    minute: c.minute,
    second: c.second,
  })
}

/** 그 해의 춘분·하지·추분·동지 (JD, UT) */
export function seasonJds(year) {
  const seasons = Seasons(year)
  return [
    { label: '춘분', jd: jdFromDate(seasons.mar_equinox.date) },
    { label: '하지', jd: jdFromDate(seasons.jun_solstice.date) },
    { label: '추분', jd: jdFromDate(seasons.sep_equinox.date) },
    { label: '동지', jd: jdFromDate(seasons.dec_solstice.date) },
  ]
}

/** 오늘 정오(UT) */
export function todayNoonJd() {
  return Math.floor(jdFromDate(new Date()) + 0.5) // JD 정수값이 그날 정오(UT)다
}
