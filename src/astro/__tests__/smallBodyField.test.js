import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { heliocentricPosition } from '../ephemeris.js'
import { RAD, angleBetween } from '../math.js'
import { CATALOG_STRIDE, catalogPosition } from '../smallBodyField.js'

const catalog = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'small-bodies.json'), 'utf8'))
const group = (id) => catalog.groups.find((g) => g.id === id)
const EPOCH = catalog.referenceEpochJD

const eclipticLongitude = (p) => Math.atan2(p.y, p.x) * RAD
const wrap180 = (deg) => ((deg + 540) % 360) - 180

describe('소천체 목록 데이터', () => {
  it('다섯 무리가 있고 개수가 맞다', () => {
    expect(catalog.groups.map((g) => g.id)).toEqual(['mainBelt', 'nearEarth', 'trojans', 'centaurs', 'kuiperBelt'])
    for (const g of catalog.groups) {
      expect(g.data.length).toBe(g.count * CATALOG_STRIDE)
      expect(g.count).toBeGreaterThan(500)
    }
    const total = catalog.groups.reduce((sum, g) => sum + g.count, 0)
    expect(total).toBeGreaterThan(30_000)
  })
})

describe('catalogPosition', () => {
  it('목록의 베스타가 정밀 계산(Horizons 요소)과 기준 시각에 0.1°, 5년 뒤에도 1° 안에서 맞는다', () => {
    const { data, count } = group('mainBelt')
    const vesta = heliocentricPosition('vesta', EPOCH)
    // 목록에서 베스타 찾기: 기준 시각에 가장 가까이 있는 천체
    let best = -1
    let bestDistance = Infinity
    for (let i = 0; i < count; i++) {
      const p = catalogPosition(data, i, 0)
      const d = Math.hypot(p.x - vesta.x, p.y - vesta.y, p.z - vesta.z)
      if (d < bestDistance) {
        bestDistance = d
        best = i
      }
    }
    expect(angleBetween(catalogPosition(data, best, 0), vesta) * RAD).toBeLessThan(0.1)
    const later = EPOCH + 5 * 365.25
    expect(angleBetween(catalogPosition(data, best, later - EPOCH), heliocentricPosition('vesta', later)) * RAD).toBeLessThan(1)
  })

  it('소행성대는 대부분 화성 궤도와 목성 궤도 사이(1.52–5.2 AU)에 있다', () => {
    const { data, count } = group('mainBelt')
    let inside = 0
    for (let i = 0; i < count; i++) {
      const p = catalogPosition(data, i, 0)
      const r = Math.hypot(p.x, p.y, p.z)
      if (r > 1.52 && r < 5.2) inside++
    }
    expect(inside / count).toBeGreaterThan(0.99)
  })

  it('목성 트로이군은 목성 앞뒤 60° 부근(L4·L5)에 모여 있다', () => {
    const { data, count } = group('trojans')
    const jupiter = eclipticLongitude(heliocentricPosition('jupiter', EPOCH))
    let near = 0
    for (let i = 0; i < count; i++) {
      const offset = Math.abs(wrap180(eclipticLongitude(catalogPosition(data, i, 0)) - jupiter))
      if (offset > 30 && offset < 95) near++
    }
    expect(near / count).toBeGreaterThan(0.9)
  })

  it('카이퍼 벨트 천체는 대부분 해왕성(30 AU)보다 바깥에 있다', () => {
    const { data, count } = group('kuiperBelt')
    let outside = 0
    for (let i = 0; i < count; i++) {
      const p = catalogPosition(data, i, 0)
      if (Math.hypot(p.x, p.y, p.z) > 28) outside++
    }
    expect(outside / count).toBeGreaterThan(0.9)
  })
})
