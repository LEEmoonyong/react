import { AstroTime, Body, HelioVector } from 'astronomy-engine'
import { describe, expect, it } from 'vitest'
import { JD_J2000 } from '../constants.js'
import {
  DWARF_PLANET_IDS,
  PLANET_IDS,
  ephemerisSource,
  heliocentricPosition,
  osculatingElements,
  standishPlanetPosition,
} from '../ephemeris.js'
import { equatorialToEcliptic } from '../frames.js'
import { positionFromElements } from '../kepler.js'
import { angleBetween, length } from '../math.js'
import { calendarToJd } from '../time.js'
import { HORIZONS_SMALL_BODIES } from './fixtures/horizonsSmallBodies.js'
import { HORIZONS_HELIOCENTRIC } from './fixtures/horizons.js'
import { HORIZONS_PLANETS } from './fixtures/horizonsPlanets.js'

const arcsec = (a, b) => angleBetween(a, b) * 206_264.806
const yearJd = (year) => calendarToJd({ year, month: 1, day: 1 })
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

// Standish 근사식 허용 오차(″). 오차는 대부분 근사식 자체에서 온다.
// 실제 최대 오차가 JPL이 밝힌 대표 오차보다 커서(예: 1911년 토성 738″, Horizons로 확인)
// 실측 최대값의 약 1.3배로 잡았다.
const TABLE1_TOLERANCE = {
  mercury: 35,
  venus: 35,
  earth: 35,
  mars: 130,
  jupiter: 680,
  saturn: 950,
  uranus: 160,
  neptune: 95,
}
const TABLE2_TOLERANCE = {
  mercury: 40,
  venus: 70,
  earth: 65,
  mars: 130,
  jupiter: 700,
  saturn: 1600,
  uranus: 1700,
  neptune: 420,
}
// astronomy-engine을 쓰는 기간(서기 1000–3000년)의 실측 최대 오차는 88″(2950년 수성)다
const ENGINE_TOLERANCE = 150
// 세레스는 목성 섭동이 커서 궤도 요소 기준 시각 사이(최대 ±1년)에서 오차가 커진다 (실측 144″).
// 명왕성(astronomy-engine)은 현재에서 멀어질수록 오차가 커진다 (1991년 2″, 2191년 25″).
const DWARF_TOLERANCE = { ceres: 180, pluto: 35, eris: 10, haumea: 10, makemake: 10 }

const AE_BODY = {
  mercury: Body.Mercury,
  venus: Body.Venus,
  earth: Body.EMB,
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
  uranus: Body.Uranus,
  neptune: Body.Neptune,
}

function astronomyEngineEcliptic(id, jdTT) {
  return equatorialToEcliptic(
    HelioVector(AE_BODY[id], AstroTime.FromTerrestrialTime(jdTT - JD_J2000)),
  )
}

describe('혼합 방식: heliocentricPosition', () => {
  it.each(PLANET_IDS)('%s: 서기 1000–3000년은 astronomy-engine으로 Horizons와 일치한다', (id) => {
    const rows = HORIZONS_PLANETS[id].filter(([jd]) => jd >= yearJd(1000))
    expect(rows.length).toBeGreaterThan(3)
    for (const [jd, x, y, z] of rows) {
      expect(arcsec(heliocentricPosition(id, jd), { x, y, z })).toBeLessThan(ENGINE_TOLERANCE)
    }
  })

  it.each(PLANET_IDS)('%s: 서기 1000년 이전에는 Standish Table 2를 쓴다', (id) => {
    const jd = yearJd(0)
    expect(heliocentricPosition(id, jd)).toEqual(standishPlanetPosition(id, jd, 'table2'))
  })

  it('2026년 토성 위치가 astronomy-engine 값과 같다', () => {
    const jd = calendarToJd({ year: 2026, month: 9, day: 14 })
    expect(heliocentricPosition('saturn', jd)).toEqual(astronomyEngineEcliptic('saturn', jd))
  })

  it('지구는 1월 초 근일점(≈0.9833 AU), 7월 초 원일점(≈1.0167 AU)에 있다', () => {
    const perihelion = length(heliocentricPosition('earth', calendarToJd({ year: 2026, month: 1, day: 3 })))
    const aphelion = length(heliocentricPosition('earth', calendarToJd({ year: 2026, month: 7, day: 6 })))
    expect(perihelion).toBeCloseTo(0.9833, 3)
    expect(aphelion).toBeCloseTo(1.0167, 3)
  })
})

describe('궤도선: osculatingElements', () => {
  it.each([...PLANET_IDS, ...DWARF_PLANET_IDS])('%s는 자기 궤도선 위에 놓인다', (id) => {
    for (const year of [500, 1500, 2026, 2200]) {
      const jd = yearJd(year)
      const onOrbit = positionFromElements(osculatingElements(id, jd))
      expect(distance(onOrbit, heliocentricPosition(id, jd))).toBeLessThan(1e-9)
    }
  })

  it('궤도 요소가 그럴듯한 값이다 (지구 a ≈ 1 AU, 목성 a ≈ 5.2 AU)', () => {
    const jd = calendarToJd({ year: 2026, month: 9, day: 14 })
    expect(osculatingElements('earth', jd).a).toBeCloseTo(1.0, 2)
    expect(osculatingElements('jupiter', jd).a).toBeCloseTo(5.2, 1)
  })
})

describe('행성: Standish Table 1 (1800–2050년)', () => {
  // astronomy-engine(VSOP87)은 이 기간 Horizons와 30″ 이내로 일치하므로 기준값으로 쓴다
  const jds = Array.from({ length: 1001 }, (_, i) => yearJd(1800) + i * 0.25 * 365.25)

  it.each(PLANET_IDS)('%s의 방향 오차가 허용 범위 안이다', (id) => {
    const worst = Math.max(
      ...jds.map((jd) => arcsec(standishPlanetPosition(id, jd, 'table1'), astronomyEngineEcliptic(id, jd))),
    )
    expect(worst).toBeLessThan(TABLE1_TOLERANCE[id])
  })

  it.each(PLANET_IDS)('%s의 거리 오차가 0.3% 미만이다', (id) => {
    for (const jd of jds) {
      const r = length(standishPlanetPosition(id, jd, 'table1'))
      const ref = length(astronomyEngineEcliptic(id, jd))
      expect(Math.abs(r - ref) / ref).toBeLessThan(0.003)
    }
  })
})

describe('행성: Standish Table 2 (기원전 3000년 – 서기 3000년)', () => {
  it.each(PLANET_IDS)('%s는 Horizons와 허용 오차 안에서 일치한다', (id) => {
    for (const [jd, x, y, z] of HORIZONS_PLANETS[id]) {
      expect(arcsec(standishPlanetPosition(id, jd, 'table2'), { x, y, z })).toBeLessThan(
        TABLE2_TOLERANCE[id],
      )
    }
  })

  it('1800–2050년은 Table 1, 그 밖은 Table 2를 자동으로 고른다', () => {
    const inside = yearJd(1900)
    const outside = yearJd(1700)
    expect(standishPlanetPosition('mars', inside)).toEqual(standishPlanetPosition('mars', inside, 'table1'))
    expect(standishPlanetPosition('mars', outside)).toEqual(standishPlanetPosition('mars', outside, 'table2'))
  })
})

describe('왜소행성', () => {
  it.each(DWARF_PLANET_IDS)('%s는 Horizons와 허용 오차 안에서 일치한다', (id) => {
    for (const [jd, x, y, z] of HORIZONS_HELIOCENTRIC[id]) {
      expect(arcsec(heliocentricPosition(id, jd), { x, y, z })).toBeLessThan(DWARF_TOLERANCE[id])
    }
  })
})

describe('대표 소천체·혜성·성간 천체', () => {
  // 실측 최대 오차(태양에서 본 방향): 베스타 13″, 팔라스 5″, 에로스 12″, 베누 63″(1999년 발견 무렵),
  // 핼리 20″, 67P 2″, ʻ오우무아무아 6″(2017년 근일점)
  const TOLERANCE = { vesta: 25, pallas: 15, eros: 25, bennu: 90, halley: 35, churyumov: 10, oumuamua: 15 }

  it.each(Object.keys(TOLERANCE))('%s는 Horizons와 허용 오차 안에서 일치한다', (id) => {
    for (const [jd, x, y, z] of HORIZONS_SMALL_BODIES[id]) {
      expect(arcsec(heliocentricPosition(id, jd), { x, y, z })).toBeLessThan(TOLERANCE[id])
    }
  })

  it('ʻ오우무아무아는 쌍곡선 궤도(e > 1)다', () => {
    expect(osculatingElements('oumuamua', calendarToJd({ year: 2017, month: 10, day: 19 })).e).toBeGreaterThan(1.1)
  })
})

describe('ephemerisSource', () => {
  it('행성은 기간에 따라 astronomy-engine / Table 2 / 범위 밖으로 나뉜다', () => {
    expect(ephemerisSource('jupiter', yearJd(2026))).toEqual({ method: 'astronomy-engine', quality: 'good' })
    expect(ephemerisSource('jupiter', yearJd(500))).toEqual({ method: 'standish-table2', quality: 'reduced' })
    expect(ephemerisSource('jupiter', yearJd(-4000))).toEqual({
      method: 'standish-table2',
      quality: 'out-of-range',
    })
  })

  it('명왕성은 서기 1000–3000년 밖에서 정확도가 떨어진다', () => {
    expect(ephemerisSource('pluto', yearJd(2026)).quality).toBe('good')
    expect(ephemerisSource('pluto', yearJd(500)).quality).toBe('reduced')
  })

  it('소천체는 궤도 요소가 있는 1700–2300년 밖에서 정확도가 떨어진다', () => {
    expect(ephemerisSource('ceres', yearJd(2026)).quality).toBe('good')
    expect(ephemerisSource('ceres', yearJd(1600)).quality).toBe('reduced')
  })

  it('알 수 없는 천체는 오류를 낸다', () => {
    expect(() => heliocentricPosition('vulcan', JD_J2000)).toThrow()
    expect(() => osculatingElements('vulcan', JD_J2000)).toThrow()
    expect(() => ephemerisSource('vulcan', JD_J2000)).toThrow()
  })
})
