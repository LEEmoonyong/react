import { describe, expect, it } from 'vitest'
import { engineHeliocentricState } from '../astronomyEngine.js'
import { GM_SUN_AU3_D2, JD_J2000 } from '../constants.js'
import { orbitalPeriodDays } from '../derived.js'
import { positionFromElements } from '../kepler.js'
import { elementsFromState } from '../orbitElements.js'

describe('elementsFromState', () => {
  it('반지름 2 AU 원궤도에서 a = 2, e ≈ 0이 나온다', () => {
    const speed = Math.sqrt(GM_SUN_AU3_D2 / 2)
    const el = elementsFromState({ x: 2, y: 0, z: 0 }, { x: 0, y: speed, z: 0 })
    expect(el.a).toBeCloseTo(2, 12)
    expect(el.e).toBeLessThan(1e-12)
    expect(el.I).toBeCloseTo(0, 12)
    expect(360 / el.n).toBeCloseTo(orbitalPeriodDays(2), 6)
  })

  it('황도면에 기울어진 궤도의 경사와 승교점을 구한다', () => {
    const speed = Math.sqrt(GM_SUN_AU3_D2 / 2)
    // x축을 승교점으로 두고 궤도면을 30° 기울인다
    const el = elementsFromState(
      { x: 2, y: 0, z: 0 },
      { x: 0, y: speed * Math.cos(Math.PI / 6), z: speed * Math.sin(Math.PI / 6) },
    )
    expect(el.I).toBeCloseTo(30, 9)
    expect(el.Omega).toBeCloseTo(0, 9)
  })

  it('지구의 상태 벡터에서 a ≈ 1 AU, e ≈ 0.0167을 얻는다', () => {
    const { position, velocity } = engineHeliocentricState('earth', JD_J2000)
    const el = elementsFromState(position, velocity)
    expect(el.a).toBeCloseTo(1.0, 3)
    expect(el.e).toBeCloseTo(0.0167, 3)
    expect(el.I).toBeLessThan(0.01)
  })

  it('구한 요소로 되돌린 위치가 원래 위치와 같다', () => {
    for (const id of ['mercury', 'earth', 'jupiter', 'pluto']) {
      const { position, velocity } = engineHeliocentricState(id, JD_J2000 + 1234.5)
      const back = positionFromElements(elementsFromState(position, velocity))
      expect(Math.hypot(back.x - position.x, back.y - position.y, back.z - position.z)).toBeLessThan(1e-12)
    }
  })
})
