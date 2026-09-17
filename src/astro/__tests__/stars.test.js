import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import skyStars from '../../data/sky/stars.json'
import { raDecToScene } from '../../scene/sky/skyMath.js'
import { eclipticToScene } from '../frames.js'
import { RAD, angleBetween } from '../math.js'
import {
  LIGHT_YEAR_AU,
  SUN_ABSOLUTE_MAGNITUDE,
  apparentMagnitude,
  bayerFlamsteedName,
  parseStar,
  raDecOf,
  splitHighLow,
} from '../stars.js'

const catalog = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'nearby-stars.json'), 'utf8'))
const stars = catalog.stars.map(parseStar)
const byProper = (name) => stars.find((s) => s.proper === name)

describe('근처 항성 목록', () => {
  it('100광년 안의 별 약 4천 개, 가장 가까운 별은 프록시마 센타우리(약 4.2광년)', () => {
    expect(stars.length).toBeGreaterThan(3500)
    expect(stars.every((s) => s.distanceAU / LIGHT_YEAR_AU <= 100.001)).toBe(true)
    expect(stars[0].name).toBe('프록시마 센타우리')
    expect(stars[0].distanceAU / LIGHT_YEAR_AU).toBeCloseTo(4.24, 1)
  })

  it('한국어 이름: 고유 이름, 바이어, 플램스티드, 글리제', () => {
    expect(byProper('Sirius').name).toBe('시리우스')
    expect(bayerFlamsteedName('52Tau Cet')).toBe('고래자리 τ')
    expect(bayerFlamsteedName('9Alp1CMa')).toBe('큰개자리 α1')
    expect(bayerFlamsteedName('61    Cyg')).toBe('백조자리 61')
    expect(stars.find((s) => s.gliese === 'Gl 65A').name).toBe('글리제 65A')
    expect(stars.find((s) => s.gliese === 'GJ 3759').name).toBe('글리제 3759')
  })
})

describe('태양에서 본 하늘이 기존 천구와 같다', () => {
  const skyByHip = new Map(skyStars.stars.map(([hip, ra, dec, mag]) => [hip, { ra, dec, mag }]))
  const matched = stars.filter((s) => s.hip && skyByHip.has(s.hip))

  it('기존 천구(6등급까지)와 겹치는 별이 수백 개 있다', () => {
    expect(matched.length).toBeGreaterThan(300)
  })

  it('방향이 0.05° 안에서 같다 (같은 J2000 위치)', () => {
    let worst = 0
    for (const star of matched) {
      const sky = skyByHip.get(star.hip)
      const direction = eclipticToScene(star.position)
      worst = Math.max(worst, angleBetween(direction, raDecToScene(sky.ra, sky.dec)) * RAD)
    }
    expect(worst).toBeLessThan(0.05)
  })

  it('절대 등급과 거리로 구한 겉보기 등급이 천구의 등급과 0.15등급 안에서 같다', () => {
    let worst = 0
    for (const star of matched) {
      worst = Math.max(worst, Math.abs(apparentMagnitude(star.absmag, star.distanceAU) - skyByHip.get(star.hip).mag))
    }
    expect(worst).toBeLessThan(0.15)
  })
})

describe('알파 센타우리에서 본 태양', () => {
  const alphaCen = byProper('Rigil Kentaurus')

  it('알파 센타우리 A는 약 4.3광년 거리다', () => {
    expect(alphaCen.distanceAU / LIGHT_YEAR_AU).toBeGreaterThan(4.2)
    expect(alphaCen.distanceAU / LIGHT_YEAR_AU).toBeLessThan(4.4)
  })

  it('태양은 카시오페이아자리 방향(적경 약 2시 40분, 적위 약 +61°)에 0.5등급쯤으로 보인다', () => {
    const toSun = { x: -alphaCen.position.x, y: -alphaCen.position.y, z: -alphaCen.position.z }
    const { raHours, decDeg } = raDecOf(toSun)
    expect(raHours).toBeGreaterThan(2.4)
    expect(raHours).toBeLessThan(2.9)
    expect(decDeg).toBeGreaterThan(59)
    expect(decDeg).toBeLessThan(62)
    expect(apparentMagnitude(SUN_ABSOLUTE_MAGNITUDE, alphaCen.distanceAU)).toBeCloseTo(0.46, 1)
  })
})

describe('상대 좌표 렌더링 정밀도', () => {
  // GPU의 32비트 실수로 흉내 낸다
  const f32 = Math.fround

  it('알파 센타우리 곁(1 AU)에서 카메라 기준 위치 오차가 0.001 AU 미만이다', () => {
    const star = byProper('Rigil Kentaurus').position
    const camera = { x: star.x + 0.6, y: star.y - 0.8, z: star.z + 0.1 }
    let worst = 0
    for (const axis of ['x', 'y', 'z']) {
      const [sh, sl] = splitHighLow(star[axis]).map(f32)
      const [ch, cl] = splitHighLow(camera[axis]).map(f32)
      const relative = f32(f32(sh - ch) + f32(sl - cl))
      worst = Math.max(worst, Math.abs(relative - (star[axis] - camera[axis])))
    }
    expect(worst).toBeLessThan(0.001)
  })

  it('나누지 않고 32비트로 빼면 오차가 훨씬 크다 (상대 좌표 렌더링이 필요한 이유)', () => {
    const star = byProper('Rigil Kentaurus').position
    const camera = { x: star.x + 0.6 }
    const naive = Math.abs(f32(f32(star.x) - f32(camera.x)) - (star.x - camera.x))
    expect(naive).toBeGreaterThan(0.001)
  })
})
