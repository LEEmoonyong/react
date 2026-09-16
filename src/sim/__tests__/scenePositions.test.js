import { describe, expect, it } from 'vitest'
import { AU_KM, JD_J2000 } from '../../astro/constants.js'
import { heliocentricPosition } from '../../astro/ephemeris.js'
import { ORBITING_IDS } from '../../data/bodies.js'
import { toScene } from '../scale.js'
import { updateScenePositions } from '../scenePositions.js'

const makeMap = () => new Map(ORBITING_IDS.map((id) => [id, { x: 0, y: 0, z: 0 }]))
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

describe('updateScenePositions', () => {
  const jd = JD_J2000 + 9000

  it('실제 스케일에서 위성의 씬 위치는 태양 중심 위치(AU)와 같다', () => {
    const positions = updateScenePositions(jd, 'real', makeMap())
    for (const id of ['moon', 'io', 'callisto']) {
      expect(distance(positions.get(id), toScene(heliocentricPosition(id, jd), 'real'))).toBeLessThan(1e-12)
    }
  })

  it('지구는 지구–달 질량중심에서 약 4,670 km 떨어진 지구 중심에 그린다', () => {
    const positions = updateScenePositions(jd, 'real', makeMap())
    const km = distance(positions.get('earth'), toScene(heliocentricPosition('earth', jd), 'real')) * AU_KM
    expect(km).toBeGreaterThan(4_300)
    expect(km).toBeLessThan(5_000)
  })

  it('교육용 스케일에서 위성은 모행성 가까이(1.5 unit 안)에 있다', () => {
    const positions = updateScenePositions(jd, 'educational', makeMap())
    expect(distance(positions.get('moon'), positions.get('earth'))).toBeLessThan(1.5)
    for (const id of ['io', 'europa', 'ganymede', 'callisto']) {
      expect(distance(positions.get(id), positions.get('jupiter'))).toBeLessThan(2)
    }
  })

  it('행성은 기존과 같은 위치에 있다', () => {
    const positions = updateScenePositions(jd, 'educational', makeMap())
    expect(distance(positions.get('mars'), toScene(heliocentricPosition('mars', jd), 'educational'))).toBe(0)
  })
})
