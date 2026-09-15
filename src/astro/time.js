import { DeltaT_JplHorizons } from 'astronomy-engine'
import { DAYS_PER_JULIAN_CENTURY, JD_J2000, JD_UNIX_EPOCH, SECONDS_PER_DAY } from './constants.js'

// 내부 시간은 율리우스일(JD). 벽시계·입력은 UT(≈UTC), 궤도 계산은 TT를 쓴다.

const MS_PER_DAY = SECONDS_PER_DAY * 1000

/** 그레고리력 첫날 1582-10-15 00:00의 JD. 이보다 앞은 율리우스력으로 본다. */
export const JD_GREGORIAN_START = 2_299_160.5

export function jdFromUnixMs(ms) {
  return ms / MS_PER_DAY + JD_UNIX_EPOCH
}

export function unixMsFromJd(jd) {
  return (jd - JD_UNIX_EPOCH) * MS_PER_DAY
}

export function jdFromDate(date) {
  return jdFromUnixMs(date.getTime())
}

/** JD → JS Date. Date는 1582년 이전에도 그레고리력이므로 화면 표시는 jdToCalendar를 쓴다. */
export function dateFromJd(jd) {
  // JD는 250만 일 단위라 float64 해상도가 수십 마이크로초다. 분 경계에서
  // 21:38:00이 21:37:59.9999로 보이지 않도록 밀리초로 반올림한다.
  return new Date(Math.round(unixMsFromJd(jd)))
}

function isGregorianDate(year, month, day) {
  return year > 1582 || (year === 1582 && (month > 10 || (month === 10 && day >= 15)))
}

/**
 * 달력 날짜 → JD (Meeus, Astronomical Algorithms 7장).
 * 연도는 천문학식(기원전 1년 = 0년). JS Date.UTC와 달리 0–99년도 그대로 다룬다.
 * @param {{year:number, month:number, day:number, hour?:number, minute?:number, second?:number}} date
 * @param {'auto'|'gregorian'|'julian'} calendar auto: 1582-10-15부터 그레고리력, 그 전은 율리우스력
 */
export function calendarToJd(
  { year, month, day, hour = 0, minute = 0, second = 0 },
  calendar = 'auto',
) {
  const dayFraction = day + (hour + (minute + second / 60) / 60) / 24
  let y = year
  let m = month
  if (m <= 2) {
    y -= 1
    m += 12
  }
  const gregorian =
    calendar === 'gregorian' || (calendar === 'auto' && isGregorianDate(year, month, day))
  let b = 0
  if (gregorian) {
    const a = Math.floor(y / 100)
    b = 2 - a + Math.floor(a / 4)
  }
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + dayFraction + b - 1524.5
}

/**
 * JD → 달력 날짜 (Meeus 7장 역변환). 밀리초 단위로 반올림한다.
 * @param {number} jd
 * @param {'auto'|'gregorian'|'julian'} calendar auto: JD_GREGORIAN_START부터 그레고리력
 */
export function jdToCalendar(jd, calendar = 'auto') {
  let z = Math.floor(jd + 0.5)
  let msOfDay = Math.round((jd + 0.5 - z) * MS_PER_DAY)
  if (msOfDay >= MS_PER_DAY) {
    z += 1
    msOfDay -= MS_PER_DAY
  }
  const gregorian = calendar === 'gregorian' || (calendar === 'auto' && z >= 2_299_161)
  let a = z
  if (gregorian) {
    const alpha = Math.floor((z - 1_867_216.25) / 36_524.25)
    a = z + 1 + alpha - Math.floor(alpha / 4)
  }
  const b = a + 1524
  const c = Math.floor((b - 122.1) / 365.25)
  const d = Math.floor(365.25 * c)
  const e = Math.floor((b - d) / 30.6001)
  const day = b - d - Math.floor(30.6001 * e)
  const month = e < 14 ? e - 1 : e - 13
  const year = month > 2 ? c - 4716 : c - 4715
  const hour = Math.floor(msOfDay / 3_600_000)
  const minute = Math.floor((msOfDay % 3_600_000) / 60_000)
  const second = (msOfDay % 60_000) / 1000
  return { year, month, day, hour, minute, second, calendar: gregorian ? 'gregorian' : 'julian' }
}

/**
 * ΔT = TT − UT, 초. JPL Horizons와 같은 모델(Espenak–Meeus 다항식, 2017년 이후는 고정).
 * 현재는 약 70초지만 서기 0년에는 약 3시간으로 커진다.
 */
export function deltaTSeconds(jdUT) {
  return DeltaT_JplHorizons(jdUT - JD_J2000)
}

export function utToTT(jdUT) {
  return jdUT + deltaTSeconds(jdUT) / SECONDS_PER_DAY
}

/** J2000부터의 율리우스 세기 수 */
export function centuriesSinceJ2000(jdTT) {
  return (jdTT - JD_J2000) / DAYS_PER_JULIAN_CENTURY
}
