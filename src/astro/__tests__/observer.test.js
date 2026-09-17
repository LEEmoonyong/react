import { describe, expect, it } from 'vitest'
import { raDecToScene } from '../../scene/sky/skyMath.js'
import { RAD } from '../math.js'
import { horizontalPosition, makeObserver, riseTransitSet, skyMatrix, twilight } from '../observer.js'
import { calendarToJd } from '../time.js'
import { KASI_SEOUL, KASI_SEOUL_2026 } from './fixtures/kasiSeoul2026.js'

const seoul = makeObserver(KASI_SEOUL)
const KST = 9 / 24

/** KASI 날짜의 한국 시각 0시 (JD, UT) */
const dayStart = (date) => calendarToJd({ year: +date.slice(0, 4), month: +date.slice(4, 6), day: +date.slice(6) }) - KST

/** JD(UT) → 한국 시각 그날 0시부터 흐른 분 (반올림 전) */
const kstMinutes = (jd, date) => (jd - dayStart(date)) * 1440

const kasiMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(2, 4)) + (hhmm.length > 4 ? Number(hhmm.slice(4)) / 60 : 0)

describe('서울 해·달 출몰 — 한국천문연구원 2026년 발표값', () => {
  it.each(KASI_SEOUL_2026)('%s 일출·일몰·시민박명이 1분 안에서 같다', (date, rise, _transit, set, civilMorning, civilEvening) => {
    const times = riseTransitSet('sun', seoul, dayStart(date))
    const civil = twilight(seoul, dayStart(date), -6)
    expect(Math.abs(Math.round(kstMinutes(times.rise, date)) - kasiMinutes(rise))).toBeLessThanOrEqual(1)
    expect(Math.abs(Math.round(kstMinutes(times.set, date)) - kasiMinutes(set))).toBeLessThanOrEqual(1)
    expect(Math.abs(Math.round(kstMinutes(civil.morning, date)) - kasiMinutes(civilMorning))).toBeLessThanOrEqual(1)
    expect(Math.abs(Math.round(kstMinutes(civil.evening, date)) - kasiMinutes(civilEvening))).toBeLessThanOrEqual(1)
  })

  it('일출·일몰은 분 단위 반올림으로 모두 정확히 같다 (실측 144건 중 144건)', () => {
    let same = 0
    let total = 0
    for (const [date, rise, , set] of KASI_SEOUL_2026) {
      const times = riseTransitSet('sun', seoul, dayStart(date))
      for (const [jd, hhmm] of [
        [times.rise, rise],
        [times.set, set],
      ]) {
        total++
        if (Math.round(kstMinutes(jd, date)) === kasiMinutes(hhmm)) same++
      }
    }
    expect(same).toBe(total)
  })

  it.each(KASI_SEOUL_2026)('%s 남중 시각이 5초 안에서 같다', (date, _rise, transit) => {
    const times = riseTransitSet('sun', seoul, dayStart(date))
    expect(Math.abs(kstMinutes(times.transit, date) - kasiMinutes(transit)) * 60).toBeLessThan(5)
  })

  it.each(KASI_SEOUL_2026)('%s 월출·월몰이 1분 안에서 같고, 없는 날은 없다고 나온다', (date, _rise, _transit, _set, _civilMorning, _civilEvening, moonrise, moonset) => {
    const times = riseTransitSet('moon', seoul, dayStart(date))
    for (const [jd, hhmm] of [
      [times.rise, moonrise],
      [times.set, moonset],
    ]) {
      if (hhmm === '----') expect(jd).toBeNull()
      else expect(Math.abs(Math.round(kstMinutes(jd, date)) - kasiMinutes(hhmm))).toBeLessThanOrEqual(1)
    }
  })
})

describe('고도·방위각', () => {
  it('정오 무렵 남중한 해는 정남(방위각 180°)에 있고, 하지 남중 고도는 90° − 위도 + 23.4°', () => {
    const times = riseTransitSet('sun', seoul, dayStart('20260621'))
    const { altitude, azimuth } = horizontalPosition('sun', times.transit, seoul, false)
    expect(Math.abs(azimuth - 180)).toBeLessThan(0.05)
    expect(altitude).toBeCloseTo(90 - KASI_SEOUL.latitude + 23.44, 0)
  })

  it('일출 시각에는 굴절을 포함한 해의 윗가장자리가 지평선에 있다 (중심 고도 약 −0.83°)', () => {
    const times = riseTransitSet('sun', seoul, dayStart('20260321'))
    expect(horizontalPosition('sun', times.rise, seoul, false).altitude).toBeCloseTo(-0.83, 1)
    expect(horizontalPosition('sun', times.rise, seoul, false).azimuth).toBeGreaterThan(85) // 춘분 무렵 거의 정동
    expect(horizontalPosition('sun', times.rise, seoul, false).azimuth).toBeLessThan(95)
  })

  it('astronomy-engine이 모르는 천체(세레스)도 고도·방위각을 구한다', () => {
    const { altitude, azimuth } = horizontalPosition('ceres', calendarToJd({ year: 2026, month: 9, day: 17 }), seoul)
    expect(altitude).toBeGreaterThanOrEqual(-90)
    expect(altitude).toBeLessThanOrEqual(90)
    expect(azimuth).toBeGreaterThanOrEqual(0)
    expect(azimuth).toBeLessThan(360)
  })
})

describe('skyMatrix (천구 → 지평 좌표)', () => {
  const apply = (m, v) => ({
    x: m[0][0] * v.x + m[0][1] * v.y + m[0][2] * v.z,
    y: m[1][0] * v.x + m[1][1] * v.y + m[1][2] * v.z,
    z: m[2][0] * v.x + m[2][1] * v.y + m[2][2] * v.z,
  })
  const altAz = (v) => ({
    altitude: Math.asin(v.y) * RAD,
    azimuth: (((Math.atan2(v.x, -v.z) * RAD) % 360) + 360) % 360,
  })
  const jd = calendarToJd({ year: 2026, month: 9, day: 17, hour: 13 })

  it('북극성의 고도는 관측지 위도와 1° 안에서 같다', () => {
    const polaris = raDecToScene(37.9529, 89.2641)
    const { altitude } = altAz(apply(skyMatrix(jd, seoul), polaris))
    expect(Math.abs(altitude - KASI_SEOUL.latitude)).toBeLessThan(1)
  })

  it('행렬로 돌린 해의 방향이 horizontalPosition(굴절 없음)과 0.02° 안에서 같다', async () => {
    const { heliocentricPosition } = await import('../ephemeris.js')
    const { eclipticToScene } = await import('../frames.js')
    const { utToTT } = await import('../time.js')
    const earth = heliocentricPosition('earth', utToTT(jd))
    const sunScene = eclipticToScene({ x: -earth.x, y: -earth.y, z: -earth.z })
    const length = Math.hypot(sunScene.x, sunScene.y, sunScene.z)
    const fromMatrix = altAz(apply(skyMatrix(jd, seoul), { x: sunScene.x / length, y: sunScene.y / length, z: sunScene.z / length }))
    const expected = horizontalPosition('sun', jd, seoul, false)
    expect(Math.abs(fromMatrix.altitude - expected.altitude)).toBeLessThan(0.02)
    expect(Math.abs(fromMatrix.azimuth - expected.azimuth)).toBeLessThan(0.05)
  })

  it('회전 행렬이다 (열이 서로 수직인 단위 벡터)', () => {
    const m = skyMatrix(jd, seoul)
    const col = (j) => ({ x: m[0][j], y: m[1][j], z: m[2][j] })
    const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
    for (let i = 0; i < 3; i++) {
      expect(dot(col(i), col(i))).toBeCloseTo(1, 12)
      for (let j = i + 1; j < 3; j++) expect(dot(col(i), col(j))).toBeCloseTo(0, 12)
    }
  })
})
