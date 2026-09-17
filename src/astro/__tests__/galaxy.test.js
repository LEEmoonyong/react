import { Constellation } from 'astronomy-engine'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { galacticBasis } from '../../scene/sky/skyMath.js'
import { galacticDirectionScene } from '../../sim/galaxyScene.js'
import { eclipticToEquatorial, raDecToVector } from '../frames.js'
import { RAD, angleBetween } from '../math.js'
import {
  KPC_LY,
  LOCAL_ARM,
  SPIRAL_ARMS,
  SUN_GALACTOCENTRIC_KPC,
  armBeta,
  armRadius,
  equatorialToGalactic,
  galacticCenterEclipticAU,
  galacticLonLat,
  galacticToEcliptic,
  galacticToEquatorial,
  galacticVector,
  galacticYearYears,
  longitudeFromSun,
  polarToGalactocentric,
} from '../galaxy.js'
import { parseStar, raDecOf } from '../stars.js'

const constellationOf = (eclipticVector) => {
  const { raHours, decDeg } = raDecOf(eclipticVector)
  return Constellation(raHours, decDeg).symbol
}

describe('은하 좌표 변환', () => {
  it('IAU 기준점: 은하 중심(적경 17h45.6m, 적위 −28.94°)과 은하 북극(12h51.4m, +27.13°)', () => {
    const center = equatorialToGalactic(raDecToVector(266.4051, -28.936175))
    expect(center.x).toBeCloseTo(1, 6)
    const pole = equatorialToGalactic(raDecToVector(192.85948, 27.12825))
    expect(pole.z).toBeCloseTo(1, 6)
  })

  it('적도 → 은하 → 적도 왕복 (행렬이 소수 10자리라 1e-9 이내)', () => {
    const v = raDecToVector(83.8, -5.4)
    const back = galacticToEquatorial(equatorialToGalactic(v))
    expect(back.x).toBeCloseTo(v.x, 9)
    expect(back.y).toBeCloseTo(v.y, 9)
    expect(back.z).toBeCloseTo(v.z, 9)
  })

  it('HYG 별의 은하 좌표: 알파 센타우리 l 315.7° b −0.7°, 시리우스 l 227.2° b −8.9°', () => {
    const rows = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'nearby-stars.json'), 'utf8')).stars
    const star = (proper) => parseStar(rows.find((row) => row[2] === proper))
    const alphaCen = galacticLonLat(star('Rigil Kentaurus').position)
    expect(alphaCen.l).toBeCloseTo(315.7, 0)
    expect(alphaCen.b).toBeCloseTo(-0.7, 0)
    const sirius = galacticLonLat(star('Sirius').position)
    expect(sirius.l).toBeCloseTo(227.2, 0)
    expect(sirius.b).toBeCloseTo(-8.9, 0)
  })

  it('천구의 은하수 셰이더 축과 3D 은하 방향이 같다 (0.001° 이내)', () => {
    const basis = galacticBasis()
    expect(angleBetween(basis.center, galacticDirectionScene(0, 0)) * RAD).toBeLessThan(0.001)
    expect(angleBetween(basis.north, galacticDirectionScene(0, 90)) * RAD).toBeLessThan(0.001)
    expect(angleBetween(basis.east, galacticDirectionScene(90, 0)) * RAD).toBeLessThan(0.001)
  })
})

describe('은하 중심 방향이 궁수자리와 일치한다', () => {
  it('모형의 은하 중심(궁수자리 A*)은 궁수자리 안, 거리 약 2만 6,600광년', () => {
    const center = galacticCenterEclipticAU()
    expect(constellationOf(center)).toBe('Sgr')
    const { raHours, decDeg } = raDecOf(center)
    expect(raHours).toBeCloseTo(17.76, 1)
    expect(decDeg).toBeCloseTo(-29.0, 0)
    const ly = Math.hypot(center.x, center.y, center.z) / 63_241.077
    expect(ly).toBeGreaterThan(26_400)
    expect(ly).toBeLessThan(26_800)
  })

  it('은하 북극은 머리털자리, 남극은 조각가자리, 반중심은 황소·마차부자리 경계', () => {
    expect(constellationOf(galacticToEcliptic(galacticVector(0, 90)))).toBe('Com')
    expect(constellationOf(galacticToEcliptic(galacticVector(0, -90)))).toBe('Scl')
    expect(['Tau', 'Aur']).toContain(constellationOf(galacticToEcliptic(galacticVector(180, 0))))
  })

  it('은하 중심은 황도 가까이(황위 −5.6°)에 있어, 동지 무렵 태양이 그 앞을 지난다', () => {
    const center = galacticCenterEclipticAU()
    const latitude = Math.asin(center.z / Math.hypot(center.x, center.y, center.z)) * RAD
    expect(latitude).toBeCloseTo(-5.6, 0)
    const eq = eclipticToEquatorial(center)
    expect(eq.z).toBeLessThan(0) // 남쪽 하늘
  })
})

describe('나선팔 모형', () => {
  const arm = (id) => SPIRAL_ARMS.find((a) => a.id === id)

  /** 태양에서 본 접선 방향(은경): 나선팔 점의 은경이 극값이 되는 곳 */
  function tangentLongitudes(a) {
    const [r0, r1] = a.rangeKpc
    const ls = []
    for (let i = 0; i <= 6000; i++) {
      const radius = r0 + ((r1 - r0) * i) / 6000
      if (radius > SUN_GALACTOCENTRIC_KPC) break // 접선은 태양 궤도 안쪽 팔에만 있다
      ls.push(longitudeFromSun(polarToGalactocentric(radius, armBeta(a, radius))))
    }
    const extrema = []
    for (let i = 1; i < ls.length - 1; i++) {
      const [x, y, z] = [ls[i - 1], ls[i], ls[i + 1]]
      if (Math.abs(x - y) > 180 || Math.abs(z - y) > 180) continue
      if ((y > x && y > z) || (y < x && y < z)) extrema.push(y)
    }
    return extrema
  }

  const near = (values, target) => Math.min(...values.map((v) => Math.abs(((v - target + 540) % 360) - 180)))

  // 관측된 접선 방향 (Vallée 2016, 여러 관측 종류의 평균)
  it.each([
    ['scutumCentaurus', 33, '방패자리'],
    ['scutumCentaurus', 310, '남십자·센타우루스자리'],
    ['sagittariusCarina', 51, '궁수자리'],
    ['sagittariusCarina', 284, '용골자리'],
    ['normaOuter', 328, '노르마자리'],
  ])('%s 팔의 접선이 은경 %i° (%s) 근처 6° 이내', (id, observed) => {
    expect(near(tangentLongitudes(arm(id)), observed)).toBeLessThan(6)
  })

  it('태양은 궁수-용골 팔(안쪽)과 페르세우스 팔(바깥쪽) 사이, 오리온 팔 안에 있다', () => {
    expect(armRadius(arm('sagittariusCarina'), 0)).toBeLessThan(SUN_GALACTOCENTRIC_KPC)
    expect(armRadius(arm('perseus'), 0)).toBeGreaterThan(SUN_GALACTOCENTRIC_KPC)
    expect(Math.abs(armRadius(LOCAL_ARM, 0) - SUN_GALACTOCENTRIC_KPC)).toBeLessThan(LOCAL_ARM.widthKpc)
  })

  it('네 팔이 한 바퀴 돌면 같은 팔로 이어진다 (노르마 → 바깥 팔)', () => {
    const a = arm('normaOuter')
    expect(armRadius(a, -2 * Math.PI) / armRadius(a, 0)).toBeCloseTo(4.0, 1)
  })

  it('은하년 약 2억 1천만 년, 은하 중심까지 약 2만 6,600광년', () => {
    expect(galacticYearYears() / 1e6).toBeGreaterThan(200)
    expect(galacticYearYears() / 1e6).toBeLessThan(225)
    expect(SUN_GALACTOCENTRIC_KPC * KPC_LY).toBeCloseTo(26_582, -2)
  })
})
