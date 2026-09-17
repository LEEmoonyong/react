import { moonPhase } from '../../astro/moonPhase.js'
import { horizontalPosition, makeObserver, riseTransitSet, twilight } from '../../astro/observer.js'
import { utToTT } from '../../astro/time.js'
import { BODIES } from '../../data/bodies.js'
import { formatClock, zonedInputToJd } from '../time/formatDateTime.js'

// 지표면 관측 안내판의 내용: 관측지 현지 날짜의 해·달 출몰, 박명, 행성의 지금 고도·방위각.

export const SKY_PLANET_IDS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']

const COMPASS = ['북', '북북동', '북동', '동북동', '동', '동남동', '남동', '남남동', '남', '남남서', '남서', '서남서', '서', '서북서', '북서', '북북서']

/** 방위각(도) → "남서 (225°)" */
export function formatAzimuth(azimuth) {
  const name = COMPASS[Math.round(azimuth / 22.5) % 16]
  return `${name} ${Math.round(azimuth)}°`
}

/** 관측지 현지 시각으로 그날 0시 (JD, UT) */
export function localDayStart(jdUT, timeZone) {
  const c = formatClock(jdUT, timeZone)
  return zonedInputToJd({ year: c.year, month: c.month, day: c.day, hour: 0, minute: 0 }, timeZone)
}

/**
 * 해·달·행성의 그날 출몰과 박명 (관측지 현지 날짜 기준). 날이 바뀔 때만 다시 계산하면 된다.
 * 시각은 "05:11" 문자열, 그날 없으면 null. polar은 극지방에서 하루 종일 떠 있거나(up) 져 있는(down) 경우.
 */
export function dayReport(site, jdUT) {
  const observer = makeObserver(site)
  const dayStart = localDayStart(jdUT, site.timeZone)
  // 한국천문연구원처럼 분 단위로 반올림한다 (formatClock은 초를 버리므로 30초를 더한다)
  const time = (jd) => (jd === null || jd === undefined ? null : formatClock(jd + 30 / 86_400, site.timeZone).timeText)

  const riseSet = (id) => {
    const t = riseTransitSet(id, observer, dayStart)
    const noon = horizontalPosition(id, dayStart + 0.5, observer)
    const polar = !t.rise && !t.set ? (noon.altitude > 0 ? 'up' : 'down') : null
    return { rise: time(t.rise), transit: time(t.transit), set: time(t.set), transitAltitude: t.transitAltitude, polar }
  }

  const civil = twilight(observer, dayStart, -6)
  const astronomical = twilight(observer, dayStart, -18)
  const phase = moonPhase(utToTT(jdUT))

  return {
    dayStart,
    sun: {
      ...riseSet('sun'),
      civilMorning: time(civil.morning),
      civilEvening: time(civil.evening),
      astronomicalMorning: time(astronomical.morning),
      astronomicalEvening: time(astronomical.evening),
    },
    moon: { ...riseSet('moon'), phaseName: phase.name, illuminated: phase.illuminatedFraction },
    planets: SKY_PLANET_IDS.map((id) => ({ id, name: BODIES[id].name, ...riseSet(id) })),
  }
}

/** 지금 하늘에 떠 있는 행성 (고도 높은 순) */
export function visiblePlanets(site, jdUT) {
  const observer = makeObserver(site)
  return SKY_PLANET_IDS.map((id) => ({ id, name: BODIES[id].name, ...horizontalPosition(id, jdUT, observer) }))
    .filter((planet) => planet.altitude > 0)
    .sort((a, b) => b.altitude - a.altitude)
}
