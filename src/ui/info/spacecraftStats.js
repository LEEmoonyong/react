import { AU_KM, C_KM_S, SECONDS_PER_DAY } from '../../astro/constants.js'
import { heliocentricPosition } from '../../astro/ephemeris.js'
import { spacecraftPosition, spacecraftSpan, spacecraftVelocity } from '../../astro/spacecraft.js'
import { calendarToJd, utToTT } from '../../astro/time.js'
import { MISSIONS } from '../../data/space/missions.js'

// 탐사선 정보 패널의 "지금" 값과 임무 사건.

const toJd = ([year, month, day, hour = 0, minute = 0]) => calendarToJd({ year, month, day, hour, minute })

/**
 * @returns {{status: 'before'|'flying'|'silent'|'after', sunDistanceAU, earthDistanceAU, signalSeconds, speedKmS,
 *   launchJdUT, events: {label, jdUT, planet?, past: boolean}[]}}
 *   status — before: 발사 전, flying: 교신 중, silent: 교신이 끊겼지만 날아가는 중, after: 궤적 자료 끝
 */
export function spacecraftStats(id, jdUT) {
  const jdTT = utToTT(jdUT)
  const mission = MISSIONS[id]
  const { start, end } = spacecraftSpan(id)
  const events = mission.events.map((event) => {
    const jd = toJd(event.date)
    return { label: event.label, planet: event.planet ?? null, jdUT: jd, past: jd <= jdUT }
  })
  const launchJdUT = events[0].jdUT
  const signalEndedJdUT = mission.signalEnded ? toJd(mission.signalEnded) : null

  let status = 'flying'
  if (jdTT < start) status = 'before'
  else if (jdTT > end) status = 'after'
  else if (signalEndedJdUT !== null && jdUT > signalEndedJdUT) status = 'silent'

  const p = spacecraftPosition(id, jdTT)
  const v = spacecraftVelocity(id, jdTT)
  const earth = heliocentricPosition('earth', jdTT)
  const earthDistanceAU = Math.hypot(p.x - earth.x, p.y - earth.y, p.z - earth.z)

  return {
    status,
    sunDistanceAU: Math.hypot(p.x, p.y, p.z),
    earthDistanceAU,
    // 전파가 지구까지 가는 데 걸리는 시간(편도)
    signalSeconds: (earthDistanceAU * AU_KM) / C_KM_S,
    speedKmS: (Math.hypot(v.x, v.y, v.z) * AU_KM) / SECONDS_PER_DAY,
    launchJdUT,
    signalEndedJdUT,
    events,
  }
}
