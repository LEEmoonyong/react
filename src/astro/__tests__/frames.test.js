import { describe, expect, it } from 'vitest'
import { OBLIQUITY_J2000_DEG } from '../constants.js'
import {
  eclipticToEquatorial,
  eclipticToScene,
  equatorialToEcliptic,
  raDecToVector,
  toSpherical,
} from '../frames.js'

const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})

describe('적도 ⇄ 황도', () => {
  it('천구 북극은 황경 90°, 황위 90° − 23.44°에 있다', () => {
    const pole = equatorialToEcliptic(raDecToVector(0, 90))
    const s = toSpherical(pole)
    expect(s.lon).toBeCloseTo(90, 6)
    expect(s.lat).toBeCloseTo(90 - OBLIQUITY_J2000_DEG, 6)
  })

  it('춘분점(적경 0, 적위 0)은 두 좌표계에서 같다', () => {
    const v = equatorialToEcliptic(raDecToVector(0, 0))
    expect(v.x).toBeCloseTo(1, 12)
    expect(v.y).toBeCloseTo(0, 12)
    expect(v.z).toBeCloseTo(0, 12)
  })

  it('왕복 변환하면 원래 벡터로 돌아온다', () => {
    const v = { x: 0.3, y: -1.2, z: 0.7 }
    const back = eclipticToEquatorial(equatorialToEcliptic(v))
    expect(back.x).toBeCloseTo(v.x, 12)
    expect(back.y).toBeCloseTo(v.y, 12)
    expect(back.z).toBeCloseTo(v.z, 12)
  })

  it('입력과 out이 같은 객체여도 된다', () => {
    const v = { x: 0.3, y: -1.2, z: 0.7 }
    const expected = equatorialToEcliptic(v)
    equatorialToEcliptic(v, v)
    expect(v).toEqual(expected)
  })
})

describe('황도 → 씬 좌표', () => {
  it('황도 북극은 씬의 +Y(위)가 된다', () => {
    expect(eclipticToScene({ x: 0, y: 0, z: 1 })).toEqual({ x: 0, y: 1, z: -0 })
  })

  it('거울 반전이 없는 회전이다 (x̂ × ŷ = ẑ가 유지된다)', () => {
    const x = eclipticToScene({ x: 1, y: 0, z: 0 })
    const y = eclipticToScene({ x: 0, y: 1, z: 0 })
    const z = eclipticToScene({ x: 0, y: 0, z: 1 })
    const c = cross(x, y)
    expect(c.x).toBeCloseTo(z.x, 12)
    expect(c.y).toBeCloseTo(z.y, 12)
    expect(c.z).toBeCloseTo(z.z, 12)
  })
})
