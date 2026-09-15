import { describe, expect, it } from 'vitest'
import { OBLIQUITY_J2000_DEG } from '../../../astro/constants.js'
import {
  bvToRgb,
  bvToTemperature,
  galacticBasis,
  magnitudeToAlpha,
  magnitudeToSize,
  raDecToScene,
} from '../skyMath.js'

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z

describe('raDecToScene', () => {
  it('춘분점(적경 0, 적위 0)은 씬의 +X 방향이다', () => {
    const p = raDecToScene(0, 0, 10)
    expect(p.x).toBeCloseTo(10, 9)
    expect(p.y).toBeCloseTo(0, 9)
    expect(p.z).toBeCloseTo(0, 9)
  })

  it('천구 북극은 황도 북극(+Y)에서 황도경사만큼 기울어 있다', () => {
    const pole = raDecToScene(0, 90)
    expect(Math.acos(pole.y) * (180 / Math.PI)).toBeCloseTo(OBLIQUITY_J2000_DEG, 6)
  })
})

describe('별 색과 크기', () => {
  it('B−V가 0.65인 별(태양)은 약 5800 K다', () => {
    expect(bvToTemperature(0.65)).toBeGreaterThan(5600)
    expect(bvToTemperature(0.65)).toBeLessThan(6000)
  })

  it('파란 별은 파랑이, 붉은 별은 빨강이 더 강하다', () => {
    const [r1, , b1] = bvToRgb(-0.2)
    const [r2, , b2] = bvToRgb(1.8)
    expect(b1).toBeGreaterThan(r1)
    expect(r2).toBeGreaterThan(b2)
  })

  it('밝은 별일수록 크고 진하다', () => {
    expect(magnitudeToSize(-1.4)).toBeGreaterThan(magnitudeToSize(2))
    expect(magnitudeToSize(2)).toBeGreaterThan(magnitudeToSize(6))
    expect(magnitudeToAlpha(0)).toBeGreaterThan(magnitudeToAlpha(5))
  })
})

describe('galacticBasis', () => {
  it('세 축이 서로 수직인 단위 벡터다', () => {
    const { north, center, east } = galacticBasis()
    expect(dot(north, center)).toBeCloseTo(0, 5)
    expect(dot(north, east)).toBeCloseTo(0, 5)
    expect(dot(center, east)).toBeCloseTo(0, 5)
    expect(dot(east, east)).toBeCloseTo(1, 5)
  })
})
