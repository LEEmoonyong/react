import { describe, expect, it } from 'vitest'
import { BAR_ANGLE_DEG, SPIRAL_ARMS, armRadius } from '../../astro/galaxy.js'
import { GALAXY_COUNTS, generateGalaxy } from '../galaxyModel.js'
import { GALAXY_FADE_END_AU, GALAXY_FADE_START_AU, galaxyVisibility } from '../galaxyScene.js'

const SMALL = { arms: 6000, local: 300, nebulae: 300, disk: 3000, bar: 3000, core: 500, dust: 1000 }
const model = generateGalaxy({ counts: SMALL })

function particles(kind) {
  const { positions, kinds } = model.light
  const out = []
  kinds.forEach((k, i) => {
    if (k === kind) out.push({ x: positions[i * 3], y: positions[i * 3 + 1], z: positions[i * 3 + 2] })
  })
  return out
}

describe('우리 은하 입자 모형', () => {
  it('같은 seed면 같은 모양, 입자 수가 설정과 같다', () => {
    const again = generateGalaxy({ counts: SMALL })
    expect(Array.from(again.light.positions.slice(0, 30))).toEqual(Array.from(model.light.positions.slice(0, 30)))
    const lightCount = SMALL.arms + SMALL.local + SMALL.nebulae + SMALL.disk + SMALL.bar + SMALL.core
    expect(model.light.sizes.length).toBe(lightCount)
    expect(model.dust.sizes.length).toBe(SMALL.dust)
    expect(Object.values(GALAXY_COUNTS).reduce((a, b) => a + b, 0)).toBeLessThan(250_000)
  })

  it('나선팔 입자의 80% 이상이 어느 팔 중심선에서 1 kpc 안, 90% 이상이 은하면에서 0.3 kpc 안', () => {
    const arm = particles(0)
    const nearArm = arm.filter((p) => {
      const radius = Math.hypot(p.x, p.y)
      const beta = Math.atan2(p.y, -p.x)
      return SPIRAL_ARMS.some((a) =>
        [-3, -2, -1, 0, 1].some((turn) => Math.abs(armRadius(a, beta + turn * 2 * Math.PI) - radius) < 1),
      )
    })
    expect(nearArm.length / arm.length).toBeGreaterThan(0.8)
    expect(arm.filter((p) => Math.abs(p.z) < 0.3).length / arm.length).toBeGreaterThan(0.9)
  })

  it('막대의 긴 축이 태양–은하 중심 선에서 은경 +27° 쪽으로 기울어 있다 (3° 이내)', () => {
    const bar = particles(4)
    let xx = 0
    let yy = 0
    let xy = 0
    for (const p of bar) {
      xx += p.x * p.x
      yy += p.y * p.y
      xy += p.x * p.y
    }
    // 공분산의 주축 방향
    const axis = (0.5 * Math.atan2(2 * xy, xx - yy) * 180) / Math.PI
    // 태양 쪽(−x)으로 뻗은 끝이 +y(은경 양수) 쪽이면 주축은 x축에서 −27° (= 153°)
    expect(Math.abs(axis + BAR_ANGLE_DEG)).toBeLessThan(3)
  })

  it('3D 은하는 태양에서 1,500광년부터 나타나 8,000광년에서 다 보인다', () => {
    expect(galaxyVisibility(0)).toBe(0)
    expect(galaxyVisibility(GALAXY_FADE_START_AU)).toBe(0)
    expect(galaxyVisibility((GALAXY_FADE_START_AU + GALAXY_FADE_END_AU) / 2)).toBeCloseTo(0.5, 5)
    expect(galaxyVisibility(GALAXY_FADE_END_AU * 10)).toBe(1)
  })
})
