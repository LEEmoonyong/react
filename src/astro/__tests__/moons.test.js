import { Body, Illumination, MakeTime, MoonPhase } from 'astronomy-engine'
import { describe, expect, it } from 'vitest'
import { AU_KM, JD_J2000 } from '../constants.js'
import { ephemerisSource, heliocentricPosition, osculatingElements } from '../ephemeris.js'
import { RAD, angleBetween } from '../math.js'
import { moonPhase, moonPhaseName } from '../moonPhase.js'
import { MOON_IDS, earthOffsetFromBarycenter, moonElements, moonOffset, moonState } from '../moons.js'
import { bodyOrientation, obliquityDeg } from '../rotation.js'
import { calendarToJd, utToTT } from '../time.js'
import { HORIZONS_MOONS } from './fixtures/horizonsMoons.js'

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const lengthKm = (v) => Math.hypot(v.x, v.y, v.z) * AU_KM

describe('위성 위치: Horizons 비교', () => {
  // 실측 최대 오차: 달 13 km, 이오 398 km, 유로파 150 km, 가니메데 249 km, 칼리스토 602 km
  const TOLERANCE_KM = { moon: 50, io: 800, europa: 400, ganymede: 500, callisto: 1000 }

  for (const id of MOON_IDS) {
    it(`${id}의 모행성 중심 위치가 ${TOLERANCE_KM[id]} km 안에서 맞는다`, () => {
      for (const [jd, x, y, z] of HORIZONS_MOONS[id]) {
        expect(lengthKm(sub(moonOffset(id, jd), { x, y, z }))).toBeLessThan(TOLERANCE_KM[id])
      }
    })

    it(`${id}의 속도가 Horizons와 1% 안에서 맞는다`, () => {
      for (const [jd, , , , vx, vy, vz] of HORIZONS_MOONS[id]) {
        const { velocity } = moonState(id, jd)
        const reference = { x: vx, y: vy, z: vz }
        expect(lengthKm(sub(velocity, reference)) / lengthKm(reference)).toBeLessThan(0.01)
      }
    })
  }
})

describe('위성 궤도 요소', () => {
  it('달: a ≈ 38.4만 km, 공전 주기(항성월) ≈ 27.3일, 황도 경사 ≈ 5.1도', () => {
    const periods = []
    const inclinations = []
    for (let d = 0; d < 400; d += 7) {
      const el = moonElements('moon', JD_J2000 + d)
      expect(el.a * AU_KM).toBeGreaterThan(370_000)
      expect(el.a * AU_KM).toBeLessThan(400_000)
      periods.push(360 / el.n)
      inclinations.push(el.I)
    }
    const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length
    expect(mean(periods)).toBeCloseTo(27.3, 0)
    expect(mean(inclinations)).toBeGreaterThan(4.9)
    expect(mean(inclinations)).toBeLessThan(5.4)
  })

  it('갈릴레이 위성의 공전 주기가 알려진 값과 맞는다', () => {
    const PERIOD_DAYS = { io: 1.769, europa: 3.551, ganymede: 7.155, callisto: 16.69 }
    for (const [id, period] of Object.entries(PERIOD_DAYS)) {
      expect(360 / moonElements(id, JD_J2000).n).toBeCloseTo(period, 1)
    }
  })

  it('osculatingElements는 위성에 대해 모행성 중심 요소를 준다', () => {
    expect(osculatingElements('io', JD_J2000)).toEqual(moonElements('io', JD_J2000))
  })

  it('궤도 요소로 되돌린 위치가 지금 위치와 같다 (위성이 궤도선 위에 놓인다)', async () => {
    const { positionFromElements } = await import('../kepler.js')
    for (const id of MOON_IDS) {
      const jd = JD_J2000 + 1234.5
      expect(lengthKm(sub(positionFromElements(moonElements(id, jd)), moonOffset(id, jd)))).toBeLessThan(1)
    }
  })
})

describe('태양 중심 위치', () => {
  it('달 = 지구–달 질량중심 + 달의 지구 중심 위치 × (1 − 1/82.3)', () => {
    const jd = JD_J2000 + 5000
    const moon = heliocentricPosition('moon', jd)
    const emb = heliocentricPosition('earth', jd)
    const geo = moonOffset('moon', jd)
    const shift = earthOffsetFromBarycenter(jd)
    const earthCenter = { x: emb.x + shift.x, y: emb.y + shift.y, z: emb.z + shift.z }
    expect(lengthKm(sub(sub(moon, earthCenter), geo))).toBeLessThan(1e-3)
    // 질량중심에서 지구 중심까지 약 4,670 km (지구 반지름 안쪽)
    expect(lengthKm(earthOffsetFromBarycenter(jd))).toBeGreaterThan(4_300)
    expect(lengthKm(earthOffsetFromBarycenter(jd))).toBeLessThan(5_000)
  })

  it('갈릴레이 위성 = 목성 + 목성 중심 위치', () => {
    const jd = JD_J2000 + 5000
    expect(lengthKm(sub(sub(heliocentricPosition('europa', jd), heliocentricPosition('jupiter', jd)), moonOffset('europa', jd)))).toBeLessThan(1e-3)
  })

  it('정확도 등급: 서기 1000–3000년 밖은 reduced', () => {
    expect(ephemerisSource('moon', JD_J2000).quality).toBe('good')
    expect(ephemerisSource('ganymede', calendarToJd({ year: 500, month: 1, day: 1 })).quality).toBe('reduced')
  })
})

describe('조석 고정', () => {
  // 칭동: 경도 방향 최대 7.9도, 위도 방향 최대 6.7도라 합치면 10도를 조금 넘을 수 있다
  it('달의 경도 0도(앞면 중심)가 늘 지구 쪽 11도 안을 향한다 (칭동)', () => {
    for (let d = 0; d < 60; d += 0.7) {
      const jdUT = JD_J2000 + 8000 + d
      const toEarth = moonOffset('moon', utToTT(jdUT))
      const { meridian } = bodyOrientation('moon', jdUT)
      expect(angleBetween(meridian, { x: -toEarth.x, y: -toEarth.y, z: -toEarth.z }) * RAD).toBeLessThan(11)
    }
  })

  it('갈릴레이 위성의 경도 0도가 목성 쪽 3도 안을 향한다', () => {
    for (const id of ['io', 'europa', 'ganymede', 'callisto']) {
      for (let d = 0; d < 20; d += 0.37) {
        const jdUT = calendarToJd({ year: 2026, month: 9, day: 17 }) + d
        const offset = moonOffset(id, utToTT(jdUT))
        const { meridian } = bodyOrientation(id, jdUT)
        expect(angleBetween(meridian, { x: -offset.x, y: -offset.y, z: -offset.z }) * RAD).toBeLessThan(3)
      }
    }
  })

  it('달의 자전축은 공전 궤도면에 대해 약 6.7도 기울어 있다', () => {
    expect(obliquityDeg('moon', JD_J2000 + 9000)).toBeGreaterThan(5.5)
    expect(obliquityDeg('moon', JD_J2000 + 9000)).toBeLessThan(7.5)
  })
})

describe('달의 위상', () => {
  const jdAt = (year, month, day, hour, minute) => utToTT(calendarToJd({ year, month, day, hour, minute }))

  it('일식 날의 신월 시각에 태양과 달의 황경 차가 0.3도 안이다', () => {
    // 2017-08-21 18:30 UT, 2024-04-08 18:21 UT (개기일식 날 삭)
    for (const jd of [jdAt(2017, 8, 21, 18, 30), jdAt(2024, 4, 8, 18, 21)]) {
      const { elongationDeg, illuminatedFraction, name } = moonPhase(jd)
      expect(Math.min(elongationDeg, 360 - elongationDeg)).toBeLessThan(0.3)
      expect(illuminatedFraction).toBeLessThan(0.001)
      expect(name).toBe('삭(신월)')
    }
  })

  it('월식 날의 보름 시각에 황경 차가 180도 ± 0.3도다', () => {
    // 2025-03-14 06:55 UT (개기월식 날 망)
    const { elongationDeg, illuminatedFraction, name } = moonPhase(jdAt(2025, 3, 14, 6, 55))
    expect(Math.abs(elongationDeg - 180)).toBeLessThan(0.3)
    expect(illuminatedFraction).toBeGreaterThan(0.999)
    expect(name).toBe('보름달')
  })

  it('한 달 동안 astronomy-engine의 MoonPhase·Illumination과 맞는다', () => {
    for (let d = 0; d < 30; d += 0.9) {
      const jdUT = calendarToJd({ year: 2026, month: 9, day: 1 }) + d
      const time = MakeTime(jdUT - JD_J2000)
      const ours = moonPhase(utToTT(jdUT))
      const diff = Math.abs(((ours.elongationDeg - MoonPhase(time) + 540) % 360) - 180)
      expect(diff).toBeLessThan(0.1)
      expect(Math.abs(ours.illuminatedFraction - Illumination(Body.Moon, time).phase_fraction)).toBeLessThan(0.003)
    }
  })

  it('위상 이름', () => {
    expect(moonPhaseName(3)).toBe('삭(신월)')
    expect(moonPhaseName(358)).toBe('삭(신월)')
    expect(moonPhaseName(40)).toBe('초승달')
    expect(moonPhaseName(92)).toBe('상현달')
    expect(moonPhaseName(130)).toBe('차오르는 달')
    expect(moonPhaseName(180)).toBe('보름달')
    expect(moonPhaseName(220)).toBe('기우는 달')
    expect(moonPhaseName(268)).toBe('하현달')
    expect(moonPhaseName(320)).toBe('그믐달')
  })
})
