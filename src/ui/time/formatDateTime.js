import {
  JD_GREGORIAN_START,
  calendarToJd,
  dateFromJd,
  jdFromUnixMs,
  jdToCalendar,
} from '../../astro/time.js'

// 화면 표시용 날짜·시각. 1582년 10월 15일부터는 시간대를 적용한 그레고리력,
// 그 이전은 역사 기록과 맞추기 위해 UTC 기준 율리우스력으로 보여 준다.

/** 연도를 사람이 읽는 형태로 (천문학식 0년 = 기원전 1년) */
export function formatYear(year) {
  return year > 0 ? `${year}` : `기원전 ${1 - year}`
}

const pad2 = (n) => String(n).padStart(2, '0')

/**
 * @param {number} jdUT
 * @param {string} timeZone IANA 시간대 (예: 'Asia/Seoul')
 * @returns {{year:number, month:number, day:number, hour:number, minute:number,
 *   yearText:string, timeText:string, meridiem:string, zone:string, calendar:string}}
 */
export function formatClock(jdUT, timeZone) {
  if (jdUT >= JD_GREGORIAN_START) {
    const formatter = new Intl.DateTimeFormat('ko-KR', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZoneName: 'short',
    })
    const parts = Object.fromEntries(
      formatter.formatToParts(dateFromJd(jdUT)).map((part) => [part.type, part.value]),
    )
    const hour = Number(parts.hour) % 24
    const minute = Number(parts.minute)
    const year = Number(parts.year)
    return {
      year,
      month: Number(parts.month),
      day: Number(parts.day),
      hour,
      minute,
      yearText: formatYear(year),
      timeText: `${pad2(hour)}:${pad2(minute)}`,
      meridiem: hour < 12 ? '오전' : '오후',
      zone: parts.timeZoneName,
      calendar: 'gregorian',
    }
  }

  const c = jdToCalendar(jdUT)
  return {
    year: c.year,
    month: c.month,
    day: c.day,
    hour: c.hour,
    minute: c.minute,
    yearText: formatYear(c.year),
    timeText: `${pad2(c.hour)}:${pad2(c.minute)}`,
    meridiem: c.hour < 12 ? '오전' : '오후',
    zone: 'UTC · 율리우스력',
    calendar: 'julian',
  }
}

/** 지금과의 차이를 사람이 읽는 문구로 */
export function formatOffset(diffDays) {
  const abs = Math.abs(diffDays)
  if (abs < 1 / 1440) return '현재 시각'
  const suffix = diffDays > 0 ? '뒤' : '전'
  if (abs >= 365.25) return `현재보다 ${(abs / 365.25).toFixed(abs >= 3652.5 ? 0 : 1)}년 ${suffix}`
  if (abs >= 1) {
    const days = Math.floor(abs)
    const hours = Math.round((abs - days) * 24)
    return `현재보다 ${days}일 ${hours}시간 ${suffix}`
  }
  const minutes = Math.round(abs * 1440)
  if (minutes >= 60) return `현재보다 ${Math.floor(minutes / 60)}시간 ${minutes % 60}분 ${suffix}`
  return `현재보다 ${minutes}분 ${suffix}`
}

// ── 입력값 → JD ────────────────────────────────────────────────────────

function utcMsFromParts({ year, month, day, hour = 0, minute = 0 }) {
  // Date.UTC는 0~99년을 1900년대로 해석하므로 setUTCFullYear를 쓴다
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(hour, minute, 0, 0)
  return date.getTime()
}

/** 그 시각 그 시간대의 UTC 오프셋(ms) */
function zoneOffsetMs(utcMs, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(new Date(utcMs))
      .map((part) => [part.type, part.value]),
  )
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  )
  return asUtc - utcMs
}

/**
 * 사용자가 입력한 그 지역 시각 → JD(UT).
 * 1582-10-15 이전은 시간대를 적용하지 않고 UTC 기준 율리우스력으로 읽는다.
 */
export function zonedInputToJd(parts, timeZone) {
  const { year, month, day } = parts
  const beforeGregorian =
    year < 1582 || (year === 1582 && (month < 10 || (month === 10 && day < 15)))
  if (beforeGregorian) return calendarToJd(parts)

  const naiveMs = utcMsFromParts(parts)
  const offset = zoneOffsetMs(naiveMs, timeZone)
  let ms = naiveMs - offset
  const corrected = zoneOffsetMs(ms, timeZone) // 서머타임 경계 보정
  if (corrected !== offset) ms = naiveMs - corrected
  return jdFromUnixMs(ms)
}
