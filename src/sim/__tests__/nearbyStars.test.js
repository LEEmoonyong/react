import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildNearbyState, temperatureToBv } from '../nearbyStars.js'

const read = (name) => JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', name), 'utf8'))
const state = buildNearbyState(read('nearby-stars.json'), read('exoplanets.json'))

describe('근처 항성 + 외계행성 목록 합치기', () => {
  it('HYG에 없는 주인 별(TRAPPIST-1 등)을 별 목록에 더하고 거리순으로 정렬한다', () => {
    const trappist = state.byKey.get('star:x-trappist-1')
    expect(trappist.name).toBe('트라피스트-1')
    expect(trappist.constellation).toBe('Aqr')
    expect(trappist.distanceAU / 63_241.077).toBeCloseTo(40.5, 0)
    // V 17.0등급인 아주 어두운 적색왜성
    expect(trappist.absmag).toBeGreaterThan(16)
    expect(state.stars.every((star, i) => i === 0 || state.stars[i - 1].distanceAU <= star.distanceAU)).toBe(true)
  })

  it('모든 행성계가 별과 이어진다 (프록시마 b → 프록시마 센타우리)', () => {
    expect(state.systems.length).toBeGreaterThan(300)
    expect(state.systems.every((system) => state.byKey.has(system.starKey))).toBe(true)
    const proximaB = state.planetByKey.get('planet:proxima-cen:b')
    expect(state.systemById.get(proximaB.systemId).starKey).toBe('star:70666')
    expect(state.byKey.get('star:70666').name).toBe('프록시마 센타우리')
  })

  it('온도 → 색지수: 태양(5,772 K)은 약 0.65, M형 왜성은 붉다', () => {
    expect(temperatureToBv(5772)).toBeCloseTo(0.65, 1)
    expect(temperatureToBv(2566)).toBeGreaterThan(1.6)
  })
})
