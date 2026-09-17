import { describe, expect, it } from 'vitest'
import { HELIOSPHERE_BOUNDARIES, NOSE_DIRECTION, boundaryDistance, boundaryLoops } from '../heliosphere.js'
import { spacecraftPosition } from '../spacecraft.js'
import { calendarToJd, utToTT } from '../time.js'

const unit = (p) => {
  const r = Math.hypot(p.x, p.y, p.z)
  return { x: p.x / r, y: p.y / r, z: p.z / r }
}
const noseOf = (id) => HELIOSPHERE_BOUNDARIES.find((b) => b.id === id).noseAU

describe('태양권 경계 개략도', () => {
  it('앞쪽은 noseAU, 꼬리 쪽은 1.8배다', () => {
    expect(boundaryDistance(100, NOSE_DIRECTION)).toBeCloseTo(100, 9)
    const tail = { x: -NOSE_DIRECTION.x, y: -NOSE_DIRECTION.y, z: -NOSE_DIRECTION.z }
    expect(boundaryDistance(100, tail)).toBeCloseTo(180, 9)
  })

  // 보이저가 경계를 지난 날 실제 거리(궤적 자료)와 개략도의 그 방향 거리를 비교한다
  it.each([
    ['voyager1', 'terminationShock', [2004, 12, 16]],
    ['voyager1', 'heliopause', [2012, 8, 25]],
    ['voyager2', 'terminationShock', [2007, 8, 30]],
    ['voyager2', 'heliopause', [2018, 11, 5]],
  ])('%s가 %s를 지난 날, 개략도 경계와 실제 거리가 10퍼센트 안에서 맞는다', (craft, boundary, [year, month, day]) => {
    const p = spacecraftPosition(craft, utToTT(calendarToJd({ year, month, day })))
    const actual = Math.hypot(p.x, p.y, p.z)
    const model = boundaryDistance(noseOf(boundary), unit(p))
    expect(Math.abs(model - actual) / actual).toBeLessThan(0.1)
  })

  it('고리는 닫혀 있고 모든 점이 경계 위에 있다', () => {
    for (const loop of boundaryLoops(120, 64)) {
      expect(Math.hypot(loop[0].x - loop.at(-1).x, loop[0].y - loop.at(-1).y, loop[0].z - loop.at(-1).z)).toBeLessThan(1e-9)
      for (const p of loop) {
        expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(boundaryDistance(120, unit(p)), 9)
      }
    }
  })
})
