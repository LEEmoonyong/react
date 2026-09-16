import { describe, expect, it } from 'vitest'
import { pickAtScreenPoint, projectedRadiusPx, resolveOverlaps, segmentHitsSphere } from '../labelLayout.js'

const label = (id, x, y, priority, visible = true) => ({ id, x, y, width: 40, height: 16, priority, visible })

describe('resolveOverlaps', () => {
  it('겹치지 않으면 모두 보인다', () => {
    const shown = resolveOverlaps([label('a', 0, 0, 1), label('b', 100, 0, 1)])
    expect([...shown].sort()).toEqual(['a', 'b'])
  })

  it('겹치면 우선순위가 높은(숫자가 작은) 라벨만 남는다', () => {
    const shown = resolveOverlaps([label('dwarf', 10, 5, 2), label('planet', 0, 0, 1)])
    expect([...shown]).toEqual(['planet'])
  })

  it('처음부터 숨겨진 라벨은 자리를 차지하지 않는다', () => {
    const shown = resolveOverlaps([label('hidden', 0, 0, 0, false), label('b', 5, 0, 1)])
    expect([...shown]).toEqual(['b'])
  })
})

describe('segmentHitsSphere', () => {
  const camera = { x: 0, y: 0, z: 10 }
  const sun = { x: 0, y: 0, z: 0 }

  it('태양 바로 뒤에 있는 천체는 가려진다', () => {
    expect(segmentHitsSphere(camera, { x: 0.1, y: 0, z: -10 }, sun, 1)).toBe(true)
  })

  it('옆으로 비켜 있으면 가려지지 않는다', () => {
    expect(segmentHitsSphere(camera, { x: 5, y: 0, z: -10 }, sun, 1)).toBe(false)
  })

  it('태양보다 카메라 쪽에 있는 천체는 가려지지 않는다', () => {
    expect(segmentHitsSphere(camera, { x: 0, y: 0, z: 5 }, sun, 1)).toBe(false)
  })
})

describe('projectedRadiusPx', () => {
  it('시야각 90도, 거리 1, 반지름 1이면 화면 높이의 절반이다', () => {
    expect(projectedRadiusPx(1, 1.000001, 90, 800)).toBeCloseTo(400, 0)
  })

  it('멀어질수록 작아진다', () => {
    expect(projectedRadiusPx(1, 100, 50, 800)).toBeLessThan(projectedRadiusPx(1, 10, 50, 800))
  })

  it('구 안에 있으면 무한대다', () => {
    expect(projectedRadiusPx(1, 0.5, 50, 800)).toBe(Infinity)
  })
})

describe('pickAtScreenPoint', () => {
  const center = { x: 400, y: 300 }
  const item = (id, x, y, radiusPx, distance, visible = true) => ({ id, x, y, radiusPx, distance, visible })

  it('조준점에 겹친 천체를 고른다', () => {
    expect(pickAtScreenPoint([item('earth', 405, 300, 2, 5)], center)).toBe('earth')
  })

  it('작은 천체도 최소 반경 안이면 고른다', () => {
    expect(pickAtScreenPoint([item('ceres', 410, 300, 1, 5)], center)).toBe('ceres')
    expect(pickAtScreenPoint([item('ceres', 430, 300, 1, 5)], center)).toBeNull()
  })

  it('겹치면 카메라에 더 가까운 천체를 고른다', () => {
    const picked = pickAtScreenPoint([item('sun', 400, 300, 200, 50), item('venus', 402, 300, 3, 8)], center)
    expect(picked).toBe('venus')
  })

  it('보이지 않는 천체는 고르지 않는다', () => {
    expect(pickAtScreenPoint([item('pluto', 400, 300, 5, 5, false)], center)).toBeNull()
  })
})
