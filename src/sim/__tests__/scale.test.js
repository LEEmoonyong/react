import { describe, expect, it } from 'vitest'
import { AU_KM } from '../../astro/constants.js'
import { sceneDistance, sceneMoonOffset, sceneRadius, sceneToRealAU, toScene } from '../scale.js'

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

describe('sceneMoonOffset', () => {
  const EARTH_KM = 6371
  const moon = { x: 384_400 / AU_KM, y: 0, z: 0 }

  it('실제 스케일에서는 실제 거리(AU)를 축만 바꿔 쓴다', () => {
    expect(sceneMoonOffset({ x: 0.001, y: 0.002, z: 0.003 }, EARTH_KM, 'real')).toEqual({ x: 0.001, y: 0.003, z: -0.002 })
  })

  it('교육용 스케일에서 달은 지구 반지름의 약 7.8배 거리에 있다', () => {
    const offset = sceneMoonOffset(moon, EARTH_KM, 'educational')
    const earthRadius = sceneRadius(EARTH_KM, 'educational')
    expect(offset.x / earthRadius).toBeCloseTo(Math.sqrt(384_400 / EARTH_KM), 6)
  })

  it('교육용 스케일에서도 위성이 모행성·서로와 겹치지 않고 거리 순서를 지킨다', () => {
    const JUPITER_KM = 69_911
    const moons = [
      [421_700, 1821.6],
      [671_034, 1560.8],
      [1_070_412, 2634.1],
      [1_882_709, 2410.3],
    ]
    let previousOuter = sceneRadius(JUPITER_KM, 'educational')
    for (const [distanceKm, radiusKm] of moons) {
      const center = sceneMoonOffset({ x: distanceKm / AU_KM, y: 0, z: 0 }, JUPITER_KM, 'educational').x
      const radius = sceneRadius(radiusKm, 'educational')
      expect(center - radius).toBeGreaterThan(previousOuter)
      previousOuter = center + radius
    }
    // 달도 지구와 겹치지 않고, 지구 궤도(10 unit)에 비해 작은 범위에 머문다
    const moonCenter = sceneMoonOffset(moon, EARTH_KM, 'educational').x
    expect(moonCenter - sceneRadius(1737.4, 'educational')).toBeGreaterThan(sceneRadius(EARTH_KM, 'educational'))
    expect(moonCenter).toBeLessThan(1.5)
  })

  it('방향은 그대로 두고 거리만 바꾼다', () => {
    const v = { x: 0.001, y: -0.002, z: 0.0005 }
    const o = sceneMoonOffset(v, EARTH_KM, 'educational')
    const scale = o.x / v.x
    expect(o.y / v.z).toBeCloseTo(scale, 9)
    expect(-o.z / v.y).toBeCloseTo(scale, 9)
  })
})

describe('sceneToRealAU', () => {
  it('toScene의 거리 압축을 되돌린다 (방향은 씬 축 그대로)', () => {
    const v = { x: 30000, y: -12000, z: 5000 }
    for (const mode of ['real', 'educational']) {
      const scene = toScene(v, mode)
      const back = sceneToRealAU(scene, mode)
      expect(Math.hypot(back.x, back.y, back.z)).toBeCloseTo(Math.hypot(v.x, v.y, v.z), 6)
      expect(back.y / Math.hypot(back.x, back.y, back.z)).toBeCloseTo(v.z / Math.hypot(v.x, v.y, v.z), 9)
    }
  })
})
