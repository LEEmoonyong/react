import {
  AngleBetween,
  AstroTime,
  Body,
  GeoVector,
  NextGlobalSolarEclipse,
  NextLunarEclipse,
  SearchGlobalSolarEclipse,
  SearchLocalSolarEclipse,
  SearchLunarEclipse,
  SearchMaxElongation,
  SearchRelativeLongitude,
} from 'astronomy-engine'
import { JD_J2000 } from './constants.js'
import { horizontalPosition } from './observer.js'

// 천문 현상 찾기: 일식·월식, 행성의 충, 수성·금성의 최대 이각, 달과 행성의 근접.
// 계산은 모두 astronomy-engine의 검색 함수를 쓰고, 이 모듈은 시각을 율리우스일(UT)로 바꿔 돌려준다.
// 화면에 보여 줄 문구는 UI(ui/events)가 만든다.

const timeOf = (jdUT) => new AstroTime(jdUT - JD_J2000)
const jdOf = (time) => time.ut + JD_J2000

/** 충을 볼 수 있는 외행성 (지구 밖 행성) */
export const OPPOSITION_IDS = ['mars', 'jupiter', 'saturn', 'uranus', 'neptune']
/** 최대 이각을 볼 수 있는 내행성 */
export const ELONGATION_IDS = ['mercury', 'venus']
/** 달과의 근접을 찾을 천체 */
export const CONJUNCTION_IDS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn']

const AE_BODY = {
  sun: Body.Sun,
  mercury: Body.Mercury,
  venus: Body.Venus,
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
  uranus: Body.Uranus,
  neptune: Body.Neptune,
  moon: Body.Moon,
}

/** 월식: 반영(penumbral)·부분(partial)·개기(total) */
export function lunarEclipses(startJdUT, endJdUT) {
  const events = []
  let eclipse = SearchLunarEclipse(timeOf(startJdUT))
  while (jdOf(eclipse.peak) <= endJdUT) {
    events.push({
      type: 'lunarEclipse',
      id: `lunar-${eclipse.peak.ut.toFixed(4)}`,
      jdUT: jdOf(eclipse.peak),
      kind: eclipse.kind,
      obscuration: eclipse.obscuration,
      partialMinutes: eclipse.sd_partial * 2,
      totalMinutes: eclipse.sd_total * 2,
      bodyId: 'moon',
    })
    eclipse = NextLunarEclipse(eclipse.peak)
  }
  return events
}

/** 일식(지구 전체 기준): 부분(partial)·금환(annular)·개기(total)·혼성(hybrid)과 중심식이 지나는 곳 */
export function solarEclipses(startJdUT, endJdUT) {
  const events = []
  let eclipse = SearchGlobalSolarEclipse(timeOf(startJdUT))
  while (jdOf(eclipse.peak) <= endJdUT) {
    events.push({
      type: 'solarEclipse',
      id: `solar-${eclipse.peak.ut.toFixed(4)}`,
      jdUT: jdOf(eclipse.peak),
      kind: eclipse.kind,
      obscuration: eclipse.obscuration ?? null,
      latitude: eclipse.latitude ?? null,
      longitude: eclipse.longitude ?? null,
      bodyId: 'sun',
    })
    eclipse = NextGlobalSolarEclipse(eclipse.peak)
  }
  return events
}

/**
 * 관측지에서 그 일식이 어떻게 보이는지 (안 보이면 null).
 * 전 세계 기준 극대 시각 하루 전부터 찾아, 같은 일식인지 시각으로 확인한다.
 */
export function localSolarEclipse(peakJdUT, observer) {
  const local = SearchLocalSolarEclipse(timeOf(peakJdUT - 1), observer)
  const peak = jdOf(local.peak.time)
  if (Math.abs(peak - peakJdUT) > 0.5) return null
  return {
    kind: local.kind,
    obscuration: local.obscuration,
    altitudeDeg: local.peak.altitude,
    peakJdUT: peak,
    beginJdUT: jdOf(local.partial_begin.time),
    endJdUT: jdOf(local.partial_end.time),
  }
}

/** 외행성의 충 (태양 반대편에 와서 밤새 보이고 가장 밝을 때) */
export function oppositions(startJdUT, endJdUT, ids = OPPOSITION_IDS) {
  const events = []
  for (const id of ids) {
    let time = timeOf(startJdUT)
    for (let i = 0; i < 40; i++) {
      time = SearchRelativeLongitude(AE_BODY[id], 0, time)
      const jdUT = jdOf(time)
      if (jdUT > endJdUT) break
      events.push({ type: 'opposition', id: `opposition-${id}-${time.ut.toFixed(3)}`, jdUT, bodyId: id })
      time = timeOf(jdUT + 30)
    }
  }
  return events
}

/** 수성·금성의 최대 이각 (해에서 가장 멀리 떨어져 보기 좋을 때). visibility: 'morning'(서방) | 'evening'(동방) */
export function maxElongations(startJdUT, endJdUT, ids = ELONGATION_IDS) {
  const events = []
  for (const id of ids) {
    let time = timeOf(startJdUT)
    for (let i = 0; i < 40; i++) {
      const event = SearchMaxElongation(AE_BODY[id], time)
      const jdUT = jdOf(event.time)
      if (jdUT > endJdUT) break
      events.push({
        type: 'maxElongation',
        id: `elongation-${id}-${event.time.ut.toFixed(3)}`,
        jdUT,
        bodyId: id,
        elongationDeg: event.elongation,
        visibility: event.visibility,
      })
      time = timeOf(jdUT + 20)
    }
  }
  return events
}

/** 지구에서 본 두 천체 사이의 각(도) */
export function separationDeg(idA, idB, jdUT) {
  const time = timeOf(jdUT)
  return AngleBetween(GeoVector(AE_BODY[idA], time, true), GeoVector(AE_BODY[idB], time, true))
}

/**
 * 달과 행성이 가까워지는 때 (하늘에서 본 각거리의 최솟값).
 * stepHours 간격으로 훑어 최솟값 부근을 황금분할로 좁힌다.
 */
export function moonConjunctions(startJdUT, endJdUT, { ids = CONJUNCTION_IDS, maxSeparationDeg = 4, stepHours = 6 } = {}) {
  const step = stepHours / 24
  const events = []
  for (const id of ids) {
    let previous = separationDeg('moon', id, startJdUT)
    let current = separationDeg('moon', id, startJdUT + step)
    for (let jd = startJdUT + step; jd < endJdUT; jd += step) {
      const next = separationDeg('moon', id, jd + step)
      if (current < previous && current < next) {
        const { jdUT, value } = refineMinimum((t) => separationDeg('moon', id, t), jd - step, jd + step)
        if (value <= maxSeparationDeg) {
          events.push({ type: 'moonConjunction', id: `moon-${id}-${jdUT.toFixed(3)}`, jdUT, bodyId: id, separationDeg: value })
        }
      }
      previous = current
      current = next
    }
  }
  return events
}

/** 구간 안 최솟값을 황금분할로 좁힌다 (1분 정밀도) */
function refineMinimum(f, lo, hi) {
  const gr = (Math.sqrt(5) - 1) / 2
  let a = lo
  let b = hi
  let c = b - (b - a) * gr
  let d = a + (b - a) * gr
  let fc = f(c)
  let fd = f(d)
  while (b - a > 1 / 1440) {
    if (fc < fd) {
      b = d
      d = c
      fd = fc
      c = b - (b - a) * gr
      fc = f(c)
    } else {
      a = c
      c = d
      fc = fd
      d = a + (b - a) * gr
      fd = f(d)
    }
  }
  const jdUT = (a + b) / 2
  return { jdUT, value: f(jdUT) }
}

/** 월식이 관측지에서 보이는지 (극대 때 달이 지평선 위) */
export function lunarEclipseVisible(jdUT, observer) {
  return horizontalPosition('moon', jdUT, observer).altitude > 0
}

/**
 * 한 기간의 천문 현상을 모아 시각순으로 돌려준다.
 * @param {number} startJdUT
 * @param {number} months 찾을 기간(개월)
 * @param {{observer?: object}} [options] observer가 있으면 관측지에서 보이는지 함께 구한다
 */
export function astronomicalEvents(startJdUT, months = 12, { observer = null } = {}) {
  const endJdUT = startJdUT + months * 30.44
  const events = [
    ...lunarEclipses(startJdUT, endJdUT),
    ...solarEclipses(startJdUT, endJdUT),
    ...oppositions(startJdUT, endJdUT),
    ...maxElongations(startJdUT, endJdUT),
    ...moonConjunctions(startJdUT, endJdUT),
  ]
  if (observer) {
    for (const event of events) {
      if (event.type === 'lunarEclipse') event.visible = lunarEclipseVisible(event.jdUT, observer)
      else if (event.type === 'solarEclipse') {
        event.local = localSolarEclipse(event.jdUT, observer)
        event.visible = Boolean(event.local)
      } else event.visible = null
    }
  }
  return events.sort((a, b) => a.jdUT - b.jdUT)
}
