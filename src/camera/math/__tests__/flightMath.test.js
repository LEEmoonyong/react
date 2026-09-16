import { describe, expect, it } from 'vitest'
import {
  axisValue,
  clampPitchDelta,
  flightSpeed,
  nearestSurface,
  pickReferenceBody,
  resolveCollision,
  smoothingFactor,
} from '../flightMath.js'

const DEG = Math.PI / 180

describe('axisValue', () => {
  it('앞·뒤 키로 -1, 0, 1을 만든다', () => {
    const pressed = new Set(['KeyW'])
    const isPressed = (code) => pressed.has(code)
    expect(axisValue(isPressed, ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown'])).toBe(1)
    pressed.add('ArrowDown')
    expect(axisValue(isPressed, ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown'])).toBe(0)
    pressed.delete('KeyW')
    expect(axisValue(isPressed, ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown'])).toBe(-1)
  })
})

describe('flightSpeed', () => {
  it('표면에 가까울수록 느리다', () => {
    expect(flightSpeed(10, 1, 1)).toBeGreaterThan(flightSpeed(1, 1, 1))
  })

  it('속도 단계와 부스트를 곱한다', () => {
    expect(flightSpeed(2, 4, 10)).toBe(80)
  })

  it('최소·최대 속도로 제한한다', () => {
    expect(flightSpeed(0, 1, 1, { min: 0.001 })).toBe(0.001)
    expect(flightSpeed(1e9, 1, 1, { max: 100 })).toBe(100)
  })
})

describe('smoothingFactor', () => {
  it('프레임을 나눠도 결과가 같다 (프레임레이트 독립)', () => {
    const once = smoothingFactor(6, 0.1)
    const half = smoothingFactor(6, 0.05)
    const twice = 1 - (1 - half) * (1 - half)
    expect(twice).toBeCloseTo(once, 12)
  })
})

describe('clampPitchDelta', () => {
  it('제한 안에서는 그대로 돌린다', () => {
    expect(clampPitchDelta(0, 10 * DEG, 89 * DEG)).toBeCloseTo(10 * DEG, 12)
  })

  it('위를 거의 다 본 상태에서는 89도까지만 올라간다', () => {
    const forwardUp = Math.sin(85 * DEG)
    expect(clampPitchDelta(forwardUp, 20 * DEG, 89 * DEG)).toBeCloseTo(4 * DEG, 10)
  })

  it('아래쪽도 제한한다', () => {
    expect(clampPitchDelta(-1, -10 * DEG, 89 * DEG)).toBeCloseTo(1 * DEG, 10)
  })
})

const earth = { id: 'earth', center: { x: 10, y: 0, z: 0 }, radius: 0.1 }
const mars = { id: 'mars', center: { x: 15, y: 0, z: 0 }, radius: 0.05 }

describe('nearestSurface', () => {
  it('중심 거리에서 반지름을 뺀 표면 거리가 가장 짧은 천체를 고른다', () => {
    const near = nearestSurface({ x: 11, y: 0, z: 0 }, [earth, mars])
    expect(near.id).toBe('earth')
    expect(near.surfaceDistance).toBeCloseTo(0.9, 12)
  })
})

describe('resolveCollision', () => {
  it('표면 안으로 들어가면 밖으로 밀고 안쪽 속도를 없앤다', () => {
    const position = { x: 10.05, y: 0, z: 0 }
    const velocity = { x: -1, y: 0.5, z: 0 }
    expect(resolveCollision(position, velocity, [earth])).toBe(true)
    expect(position.x).toBeCloseTo(10 + 0.1 * 1.02, 12)
    expect(velocity.x).toBeCloseTo(0, 12)
    expect(velocity.y).toBe(0.5) // 표면을 따라 미끄러지는 성분은 남는다
  })

  it('밖에 있으면 건드리지 않는다', () => {
    const position = { x: 12, y: 0, z: 0 }
    const velocity = { x: -1, y: 0, z: 0 }
    expect(resolveCollision(position, velocity, [earth])).toBe(false)
    expect(position.x).toBe(12)
  })
})

describe('pickReferenceBody', () => {
  it('반지름의 40배 안으로 들어오면 그 천체에 잠긴다', () => {
    expect(pickReferenceBody(null, { x: 13, y: 0, z: 0 }, [earth])).toBe('earth') // 30R
    expect(pickReferenceBody(null, { x: 15, y: 0, z: 0 }, [earth])).toBeNull() // 50R
  })

  it('잠긴 뒤에는 60배까지 유지해 경계에서 깜빡이지 않는다', () => {
    expect(pickReferenceBody('earth', { x: 15, y: 0, z: 0 }, [earth])).toBe('earth') // 50R
    expect(pickReferenceBody('earth', { x: 17, y: 0, z: 0 }, [earth])).toBeNull() // 70R
  })

  it('여러 천체 영향권이 겹치면 반지름 대비 더 가까운 쪽을 고른다', () => {
    expect(pickReferenceBody(null, { x: 14.9, y: 0, z: 0 }, [earth, mars])).toBe('mars')
  })

  describe('위성', () => {
    // 지구 반지름 0.3, 달은 지구에서 3 떨어져 있고 반지름 0.1
    const moon = { id: 'moon', parent: 'earth', center: { x: 3, y: 0, z: 0 }, radius: 0.1 }
    const planet = { id: 'earth', center: { x: 0, y: 0, z: 0 }, radius: 0.3 }

    it('지구에 잠겨 있어도 달 반지름의 10배 안으로 가면 달로 바꾼다', () => {
      expect(pickReferenceBody('earth', { x: 2.5, y: 0, z: 0 }, [planet, moon])).toBe('moon') // 달까지 5R
      expect(pickReferenceBody('earth', { x: 1.5, y: 0, z: 0 }, [planet, moon])).toBe('earth') // 달까지 15R
    })

    it('달에서는 15배까지 유지하고, 벗어나면 지구로 돌아간다', () => {
      expect(pickReferenceBody('moon', { x: 1.8, y: 0, z: 0 }, [planet, moon])).toBe('moon') // 12R
      expect(pickReferenceBody('moon', { x: 1.2, y: 0, z: 0 }, [planet, moon])).toBe('earth') // 18R, 지구까지 4R
    })

    it('잠긴 천체가 없으면 반지름 대비 가까운 쪽을 고른다', () => {
      expect(pickReferenceBody(null, { x: 2.5, y: 0, z: 0 }, [planet, moon])).toBe('moon')
    })
  })
})
