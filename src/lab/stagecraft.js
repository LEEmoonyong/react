import { SECONDS_PER_DAY } from '../astro/constants.js'
import { DESTINATIONS, LANDINGS } from './parts.js'
import { ASCENT_SECONDS, DESCENT_SECONDS } from './trajectory.js'
import { clamp, smoothstep } from './vec.js'

// 발사와 착륙 때 무엇이 언제 일어나는지. 3D 장면과 비행 안내판이 같은 시각표를 쓴다.
// 발사 쪽은 "발사 뒤 몇 초", 착륙 쪽은 "도착 몇 초 전"이다.

const BOOSTER_SEPARATION = 110
const FAIRING_SEPARATION = 245
const CHUTE_OPEN = 150
const RETRO_START = 35
const AIRBAG_START = 60

/** 아랫단이 떨어지는 시각. 마지막 단은 지구를 떠난 뒤에 떨어진다 */
export const stageDropTimes = (stages) => [ASCENT_SECONDS * 0.3, ASCENT_SECONDS * 0.8].slice(0, Math.max(stages - 1, 0))

const clock = (plan, jdTT) => ({
  since: (jdTT - plan.launchJd) * SECONDS_PER_DAY,
  injected: (jdTT - plan.injectJd) * SECONDS_PER_DAY,
  left: (plan.arriveJd - jdTT) * SECONDS_PER_DAY,
})

/** 로켓과 탐사선의 겉모습: 무엇이 떨어져 나갔고 무엇이 켜져 있는지 */
export function flightState({ plan, design }, jdTT) {
  const { since, injected, left } = clock(plan, jdTT)
  const stages = design.stages.length
  const dropped = injected > 400 ? stages : stageDropTimes(stages).filter((t) => since > t).length
  const landing = LANDINGS[design.landing]
  const landingNow = plan.mission === 'land' && left < DESCENT_SECONDS
  const air = landingNow && Boolean(DESTINATIONS[plan.destination].atmosphere)
  const chute = air && landing.chute
  const crane = design.landing === 'skycrane'
  // 역추진을 함께 쓰면 낙하산은 엔진을 켤 때 떼어 버린다
  const released = landing.retro ? smoothstep(0, 6, RETRO_START - left) : smoothstep(0, 90, -left)
  const retro = landingNow && left > 0 && landing.retro && (chute ? left < RETRO_START : true)
  return {
    dropped,
    boosters: design.booster !== 'none' && since < BOOSTER_SEPARATION,
    fairing: since < FAIRING_SEPARATION,
    burning:
      (since >= -1.5 && since < ASCENT_SECONDS) ||
      (injected > -60 && injected < 400) ||
      (plan.mission === 'orbit' && left > 0 && left < 400) ||
      (retro && !(crane && chute)),
    chute: chute ? smoothstep(0, 12, CHUTE_OPEN - left) * (1 - released) : 0,
    airbag: chute && design.landing === 'airbag' ? smoothstep(0, 8, AIRBAG_START - left) * (1 - smoothstep(60, 110, -left)) : 0,
    crane: crane && chute && left < RETRO_START && left > -60 ? 1 : 0,
    craneAway: clamp(-left / 60, 0, 1),
    // 공기에 부딪혀 달아오르는 구간
    entry: air ? smoothstep(0, 60, DESCENT_SECONDS - left) * smoothstep(0, 60, left - CHUTE_OPEN - 10) : 0,
  }
}

/** 안내판에 잠깐 보여 줄 사건 */
export function flightEvent({ plan, design }, jdTT) {
  const { since, left } = clock(plan, jdTT)
  if (since < 0) return null
  if (since < ASCENT_SECONDS) {
    const events = [
      [0, '이륙'],
      ...stageDropTimes(design.stages.length).map((t, i) => [t, `${i + 1}단 분리`]),
      [FAIRING_SEPARATION, '페어링 분리'],
    ]
    if (design.booster !== 'none') events.push([BOOSTER_SEPARATION, '보조 로켓 분리'])
    return events.filter(([t]) => since >= t && since < t + 45).sort((a, b) => b[0] - a[0])[0]?.[1] ?? null
  }
  if (plan.mission !== 'land' || left > DESCENT_SECONDS || left < 0) return null
  const landing = LANDINGS[design.landing]
  const air = Boolean(DESTINATIONS[plan.destination].atmosphere)
  if (!air) return landing.retro ? '역추진으로 내려가는 중' : '내려가는 중'
  if (landing.chute && landing.retro && left < RETRO_START) return design.landing === 'skycrane' ? '줄로 내리는 중' : '역추진 점화'
  if (design.landing === 'airbag' && left < AIRBAG_START) return '에어백 부풀림'
  if (landing.chute && left < CHUTE_OPEN) return '낙하산 펼침'
  return '대기권 진입'
}
