import { describe, expect, it } from 'vitest'
import { AU_KM } from '../../astro/constants.js'
import { sceneDistance, sceneRadius, toScene } from '../scale.js'

describe('실제 스케일', () => {
  it('1 AU가 1 unit이다', () => {
    expect(sceneDistance(5.2, 'real')).toBe(5.2)
  })

  it('반지름도 실제 비율이다', () => {
    expect(sceneRadius(AU_KM, 'real')).toBe(1)
  })
})

describe('교육용 스케일', () => {
  it('지구 궤도가 10 unit이다', () => {
    expect(sceneDistance(1, 'educational')).toBeCloseTo(10, 12)
  })

  it('거리 순서는 유지하면서 압축한다', () => {
    const earth = sceneDistance(1, 'educational')
    const neptune = sceneDistance(30, 'educational')
    expect(neptune).toBeGreaterThan(earth)
    expect(neptune / earth).toBeLessThan(30)
  })

  it('크기 순서는 유지하면서 작은 천체도 보이게 키운다', () => {
    const earth = sceneRadius(6371, 'educational')
    const jupiter = sceneRadius(69_911, 'educational')
    const ceres = sceneRadius(469.7, 'educational')
    expect(jupiter).toBeGreaterThan(earth)
    expect(earth).toBeGreaterThan(ceres)
    expect(ceres).toBeGreaterThan(0.01)
    expect(jupiter / earth).toBeLessThan(69_911 / 6371)
  })
})

describe('toScene', () => {
  it('황도 북극(+z)이 씬의 +Y가 된다', () => {
    expect(toScene({ x: 0, y: 0, z: 1 }, 'real')).toEqual({ x: 0, y: 1, z: -0 })
  })

  it('거리를 압축해도 방향은 그대로다', () => {
    const v = { x: 3, y: -4, z: 0 }
    const p = toScene(v, 'educational')
    expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(sceneDistance(5, 'educational'), 12)
    expect(p.x / p.z).toBeCloseTo(v.x / -v.y, 12)
  })

  it('원점은 원점으로 간다', () => {
    expect(toScene({ x: 0, y: 0, z: 0 }, 'educational')).toEqual({ x: 0, y: 0, z: -0 })
  })
})
