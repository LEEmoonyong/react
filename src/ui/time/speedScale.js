// 조그 슬라이더 눈금 ⇄ 시간 속도.
// rate는 실제 1초 동안 흐르는 시뮬레이션 초. 가운데(0)가 멈춤, 좌우로 갈수록 빨라진다.

const MINUTE = 60
const HOUR = 3600
const DAY = 86_400
const WEEK = 7 * DAY
const MONTH = 30.44 * DAY
const YEAR = 365.25 * DAY

/** 눈금 1~10에 해당하는 속도와 이름 */
export const RATE_STEPS = [
  { rate: 1, label: '실시간' },
  { rate: MINUTE, label: '1분/초' },
  { rate: 10 * MINUTE, label: '10분/초' },
  { rate: HOUR, label: '1시간/초' },
  { rate: 6 * HOUR, label: '6시간/초' },
  { rate: DAY, label: '1일/초' },
  { rate: WEEK, label: '1주/초' },
  { rate: MONTH, label: '1개월/초' },
  { rate: YEAR, label: '1년/초' },
  { rate: 10 * YEAR, label: '10년/초' },
]

export const MAX_INDEX = RATE_STEPS.length

/** 눈금 위치(-10…10) → 속도 */
export function indexToRate(index) {
  const clamped = Math.max(-MAX_INDEX, Math.min(MAX_INDEX, Math.round(index)))
  if (clamped === 0) return 0
  return Math.sign(clamped) * RATE_STEPS[Math.abs(clamped) - 1].rate
}

/** 속도 → 가장 가까운 눈금 위치 */
export function rateToIndex(rate) {
  if (rate === 0) return 0
  const magnitude = Math.abs(rate)
  let best = 1
  for (let i = 2; i <= MAX_INDEX; i++) {
    const step = RATE_STEPS[i - 1].rate
    if (Math.abs(Math.log(step / magnitude)) < Math.abs(Math.log(RATE_STEPS[best - 1].rate / magnitude))) {
      best = i
    }
  }
  return Math.sign(rate) * best
}

/** 속도 → 화면에 쓸 이름 */
export function formatRate(rate) {
  if (rate === 0) return '멈춤'
  const { label } = RATE_STEPS[Math.abs(rateToIndex(rate)) - 1]
  if (label === '실시간') return rate > 0 ? '실시간' : '과거로 실시간'
  return `${rate > 0 ? '미래로' : '과거로'} ${label}`
}
