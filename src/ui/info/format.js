import { AU_KM } from '../../astro/constants.js'

// 정보 패널의 숫자 표시. 큰 수는 한국어 단위(만·억)로 읽기 쉽게 쓴다.

const group = (n) => Math.round(n).toLocaleString('ko-KR')

/** 1억 미만은 쉼표로(58,232), 1억 이상은 만 단위까지 반올림해 억·만으로(1억 5,210만) 쓴다 */
export function formatKoreanNumber(value) {
  const n = Math.round(Math.abs(value))
  const sign = value < 0 ? '-' : ''
  if (n < 100_000_000) return sign + group(n)
  if (n >= 1e12) {
    // 조 단위: 억까지만 보인다 (은하 규모 비행 속도 등)
    const totalEok = Math.round(n / 1e8)
    const jo = Math.floor(totalEok / 10_000)
    const eok = totalEok % 10_000
    return eok === 0 ? `${sign}${group(jo)}조` : `${sign}${group(jo)}조 ${group(eok)}억`
  }
  const totalMan = Math.round(n / 10_000) // 먼저 만 단위로 반올림해야 "1억 10,000만" 같은 표기가 안 나온다
  const eok = Math.floor(totalMan / 10_000)
  const man = totalMan % 10_000
  return man === 0 ? `${sign}${group(eok)}억` : `${sign}${group(eok)}억 ${group(man)}만`
}

/** AU → "1.0167 AU (1억 5,210만 km)" */
export function formatDistanceAU(au) {
  const digits = au < 10 ? 4 : au < 100 ? 3 : 2
  return `${au.toFixed(digits)} AU (${formatKoreanNumber(au * AU_KM)} km)`
}

/** 반지름(km) → "6,371 km", "8.4 km", "245 m" (작은 소천체도 0으로 보이지 않게) */
export function formatRadiusKm(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`
  if (km < 100) return `${Number(km.toFixed(1))} km`
  return `${formatKoreanNumber(km)} km`
}

const LIGHT_YEAR_AU = 63_241.077

/**
 * 먼 거리(AU) → 단위를 골라 쓴다.
 * 1만 AU 이상은 광년("4.37광년 (27.6만 AU)"), 그보다 가까우면 AU, 0.01 AU 미만은 km.
 */
export function formatLongDistance(au) {
  if (au >= 10_000) return `${(au / LIGHT_YEAR_AU).toFixed(au >= 10 * LIGHT_YEAR_AU ? 1 : 2)}광년 (${formatKoreanNumber(au)} AU)`
  if (au >= 0.01) return formatDistanceAU(au)
  return `${formatKoreanNumber(au * AU_KM)} km`
}

/** 초 → "8분 19초", "4시간 10분", "2일 3시간" */
export function formatDurationSeconds(seconds) {
  const s = Math.round(seconds)
  if (s < 60) return `${s}초`
  if (s < 3600) return `${Math.floor(s / 60)}분 ${s % 60}초`
  // 작은 단위로 먼저 반올림해 "299일 24시간"처럼 넘치지 않게 한다
  const minutes = Math.round(s / 60)
  if (minutes < 1440) return `${Math.floor(minutes / 60)}시간 ${minutes % 60}분`
  const hours = Math.round(s / 3600)
  return `${Math.floor(hours / 24)}일 ${hours % 24}시간`
}

/** 일 → "365.3일 (1.00년)", "88.0일", "1.77일" */
export function formatPeriodDays(days) {
  if (days < 10) return `${days.toFixed(2)}일`
  if (days < 365.25) return `${days.toFixed(1)}일`
  return `${formatKoreanNumber(days)}일 (${(days / 365.25).toFixed(2)}년)`
}

/** 자전 주기(시간, 음수면 역자전) → "23.93시간", "243.0일 (역자전)" */
export function formatRotationHours(hours) {
  const retro = hours < 0 ? ' (역자전)' : ''
  const h = Math.abs(hours)
  return h < 48 ? `${h.toFixed(2)}시간${retro}` : `${(h / 24).toFixed(1)}일${retro}`
}

const SUPERSCRIPT = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }

/** 5.97e24 → "5.97 × 10²⁴" */
export function formatScientific(value, digits = 3) {
  const exponent = Math.floor(Math.log10(Math.abs(value)))
  const mantissa = value / 10 ** exponent
  const sup = String(exponent)
    .split('')
    .map((c) => SUPERSCRIPT[c])
    .join('')
  return `${mantissa.toPrecision(digits)} × 10${sup}`
}

/** 각도 차이(초각) → "12″", "3.4′", "1.25°" */
export function formatArcseconds(arcsec) {
  if (arcsec < 60) return `${arcsec.toFixed(0)}″`
  if (arcsec < 3600) return `${(arcsec / 60).toFixed(1)}′`
  return `${(arcsec / 3600).toFixed(2)}°`
}
