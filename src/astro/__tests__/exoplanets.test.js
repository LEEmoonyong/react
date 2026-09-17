import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  habitableZone,
  keplerPeriodDays,
  parsePlanet,
  planetKind,
  planetSkyPosition,
  semiMajorAxisFromPeriod,
  skyBasis,
  skyToEcliptic,
} from '../exoplanets.js'

const catalog = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'exoplanets.json'), 'utf8'))
const systems = catalog.systems.map((system) => ({ ...system, planets: system.planets.map((row) => parsePlanet(row, system)) }))
const system = (host) => systems.find((s) => s.host === host)
const planet = (host, letter) => system(host).planets.find((p) => p.letter === letter)

describe('외계행성 목록', () => {
  it('100광년 안의 행성 500개 이상, 가장 가까운 행성계는 프록시마 센타우리', () => {
    const count = systems.reduce((sum, s) => sum + s.planets.length, 0)
    expect(count).toBeGreaterThan(500)
    expect(systems.every((s) => s.distPc * 3.2616 < 100.01)).toBe(true)
    expect(systems[0].host).toBe('Proxima Cen')
    expect(system('TRAPPIST-1').planets.map((p) => p.letter).join('')).toBe('bcdefgh')
  })
})

describe('케플러 엔진으로 구한 공전 주기가 자료와 일치한다', () => {
  it('태양·지구(1 AU)는 365.26일', () => {
    expect(keplerPeriodDays(1, 1)).toBeCloseTo(365.256, 1)
    expect(semiMajorAxisFromPeriod(365.256_363, 1)).toBeCloseTo(1, 5)
  })

  it.each([
    ['Proxima Cen', 'b', 11.19],
    ['TRAPPIST-1', 'e', 6.1],
    ['51 Peg', 'b', 4.23],
    ['eps Eri', 'b', 2690],
    ['GJ 876', 'b', 61.1],
  ])('%s %s: 긴반지름과 별 질량으로 계산한 주기가 자료(%f일)와 5% 이내', (host, letter, published) => {
    const p = planet(host, letter)
    expect(p.periodDays).toBeCloseTo(published, published > 100 ? -2 : 1)
    const computed = keplerPeriodDays(p.aAU, system(host).mass)
    expect(Math.abs(computed / p.periodDays - 1)).toBeLessThan(0.05)
  })

  it('긴반지름·별 질량이 모두 있는 행성의 90% 이상이 10% 이내로 맞는다', () => {
    const checked = []
    for (const s of systems) {
      if (!s.mass || s.circumbinary) continue
      for (const p of s.planets) {
        if (p.aDerived || !p.aAU) continue
        checked.push(Math.abs(keplerPeriodDays(p.aAU, s.mass) / p.periodDays - 1))
      }
    }
    expect(checked.length).toBeGreaterThan(400)
    expect(checked.filter((x) => x < 0.1).length / checked.length).toBeGreaterThan(0.9)
  })

  it('시뮬레이션에서 한 주기가 지나면 같은 자리로 돌아온다 (TRAPPIST-1 행성 7개)', () => {
    const jd = 2_461_300.25
    for (const p of system('TRAPPIST-1').planets) {
      const a = planetSkyPosition(p, jd)
      const b = planetSkyPosition(p, jd + p.periodDays)
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1e-9)
      const half = planetSkyPosition(p, jd + p.periodDays / 2)
      expect(Math.hypot(a.x - half.x, a.y - half.y, a.z - half.z)).toBeGreaterThan(1.9 * p.aAU * (1 - p.e))
    }
  })

  it('통과 시각에는 행성이 별과 지구 사이에 있고, 반 주기 뒤에는 별 뒤에 있다', () => {
    for (const [host, letter] of [
      ['TRAPPIST-1', 'e'],
      ['HD 189733', 'b'],
    ]) {
      const p = planet(host, letter)
      expect(p.transiting).toBe(true)
      const transit = planetSkyPosition(p, p.transitMidBJD + 10 * p.periodDays)
      // 하늘에 비친 별–행성 거리(X, Y)가 별 반지름보다 작아 별 앞을 지나고, Z는 지구 쪽(+)
      const starRadiusAU = system(host).radius * 0.004_650_47
      expect(Math.hypot(transit.x, transit.y)).toBeLessThan(starRadiusAU)
      expect(transit.z).toBeGreaterThan(0.9 * p.aAU * (1 - p.e))
      const behind = planetSkyPosition(p, p.transitMidBJD + 10.5 * p.periodDays)
      expect(behind.z).toBeLessThan(0)
    }
  })
})

describe('하늘 좌표 축', () => {
  it('북·동·지구 쪽 축이 서로 수직인 오른손 좌표계이고, 지구 쪽 축은 태양을 향한다', () => {
    const host = { x: 3e5, y: -1.2e6, z: 4e5 }
    const { north, east, toward } = skyBasis(host)
    const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
    expect(dot(north, east)).toBeCloseTo(0, 12)
    expect(dot(north, toward)).toBeCloseTo(0, 12)
    const cross = { x: north.y * east.z - north.z * east.y, y: north.z * east.x - north.x * east.z, z: north.x * east.y - north.y * east.x }
    expect(dot(cross, toward)).toBeCloseTo(1, 12)
    const back = skyToEcliptic({ x: 0, y: 0, z: 1 }, { north, east, toward })
    expect(dot(back, host)).toBeLessThan(0)
  })
})

describe('생명 가능 지대와 행성 종류', () => {
  it('태양: 약 0.95–1.68 AU, 지구가 안에 있다', () => {
    const hz = habitableZone(1, 5780)
    expect(hz.inner).toBeGreaterThan(0.9)
    expect(hz.inner).toBeLessThan(1)
    expect(hz.outer).toBeGreaterThan(1.6)
    expect(hz.outer).toBeLessThan(1.75)
  })

  it('TRAPPIST-1은 e·f·g가 생명 가능 지대 안, b·c·d·h는 밖 (Kopparapu 보수적 기준)', () => {
    const s = system('TRAPPIST-1')
    const hz = habitableZone(10 ** s.logLum, s.teff)
    const inside = s.planets.filter((p) => p.aAU >= hz.inner && p.aAU <= hz.outer).map((p) => p.letter)
    expect(inside).toEqual(['e', 'f', 'g'])
  })

  it('프록시마 센타우리 b는 생명 가능 지대 안', () => {
    const s = system('Proxima Cen')
    const hz = habitableZone(10 ** s.logLum, s.teff)
    const b = planet('Proxima Cen', 'b')
    expect(b.aAU).toBeGreaterThan(hz.inner)
    expect(b.aAU).toBeLessThan(hz.outer)
  })

  it('반지름으로 나눈 종류', () => {
    expect(planetKind(1).id).toBe('rocky')
    expect(planetKind(2.5).id).toBe('subNeptune')
    expect(planetKind(13).id).toBe('giant')
  })
})
