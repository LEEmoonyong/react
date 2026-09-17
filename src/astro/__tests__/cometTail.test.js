import { describe, expect, it } from 'vitest'
import { RAD, angleBetween } from '../math.js'
import { TAIL_MAX_DISTANCE, cometTail, tailLength } from '../cometTail.js'

describe('혜성 꼬리', () => {
  it('태양에 가까울수록 길고, 5 AU 밖에서는 없다', () => {
    expect(tailLength(0.6)).toBeGreaterThan(tailLength(1))
    expect(tailLength(1)).toBeGreaterThan(tailLength(3))
    expect(tailLength(TAIL_MAX_DISTANCE)).toBe(0)
    expect(tailLength(0.1)).toBeLessThanOrEqual(0.6)
  })

  it('이온 꼬리는 태양 반대쪽을 향한다', () => {
    const position = { x: 0.8, y: 0.3, z: 0.1 }
    const { ion } = cometTail(position, { x: 0, y: 1, z: 0 })
    const direction = { x: ion.at(-1).x - position.x, y: ion.at(-1).y - position.y, z: ion.at(-1).z - position.z }
    expect(angleBetween(direction, position) * RAD).toBeLessThan(1e-6)
  })

  it('먼지 꼬리는 진행 방향 뒤쪽으로 휜다', () => {
    const position = { x: 1, y: 0, z: 0 }
    const velocity = { x: 0, y: 1, z: 0 } // +y로 움직인다
    const { dust } = cometTail(position, velocity)
    expect(dust.at(-1).x).toBeGreaterThan(1) // 태양 반대쪽으로 뻗으면서
    expect(dust.at(-1).y).toBeLessThan(0) // 진행 반대쪽(-y)으로 휜다
  })
})
