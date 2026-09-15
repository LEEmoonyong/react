import { describe, expect, it } from 'vitest'
import { heliocentricPosition } from '../../../astro/ephemeris.js'
import { equatorialToEcliptic, raDecToVector, toSpherical } from '../../../astro/frames.js'
import { calendarToJd, utToTT } from '../../../astro/time.js'
import { raDecToScene } from '../../../scene/sky/skyMath.js'
import constellations from '../constellations.json'
import starData from '../stars.json'

const SIRIUS = 32349
const BETELGEUSE = 27989
const BELLATRIX = 25336
const RIGEL = 24436
const REGULUS = 49669
const DENEBOLA = 57632

function star(hip) {
  const row = starData.stars.find((r) => r[0] === hip)
  if (!row) throw new Error('HIP ' + hip + ' 없음')
  return { ra: row[1], dec: row[2], mag: row[3] }
}

function eclipticLongitude(s) {
  return toSpherical(equatorialToEcliptic(raDecToVector(s.ra, s.dec))).lon
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

function cross(a, b) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }
}

function sceneOf(hip) {
  const s = star(hip)
  return raDecToScene(s.ra, s.dec)
}

describe('별 데이터', () => {
  it('6등급까지 약 5천 개의 별이 있다', () => {
    expect(starData.stars.length).toBeGreaterThan(4500)
    expect(Math.max(...starData.stars.map((r) => r[3]))).toBeLessThanOrEqual(6.5)
  })

  it('시리우스 좌표가 알려진 값과 같다 (적경 101.29도, 적위 -16.72도)', () => {
    const s = star(SIRIUS)
    expect(s.ra).toBeCloseTo(101.29, 1)
    expect(s.dec).toBeCloseTo(-16.72, 1)
  })

  it('지구에서 오리온자리를 보면 베텔게우스가 벨라트릭스의 왼쪽(동쪽), 리겔보다 위에 있다', () => {
    // 원점의 관측자가 오리온자리를 북쪽이 위가 되게 바라볼 때의 화면 위·오른쪽 방향
    const target = raDecToScene(83.8, 0)
    const pole = raDecToScene(0, 90)
    const along = dot(pole, target)
    const up = { x: pole.x - along * target.x, y: pole.y - along * target.y, z: pole.z - along * target.z }
    const right = cross(target, up)
    expect(dot(sceneOf(BETELGEUSE), right)).toBeLessThan(dot(sceneOf(BELLATRIX), right))
    expect(dot(sceneOf(BETELGEUSE), up)).toBeGreaterThan(dot(sceneOf(RIGEL), up))
  })
})

describe('별자리 데이터', () => {
  it('IAU 88개 별자리가 모두 한국어 이름과 선을 가진다', () => {
    const main = constellations.filter((c) => !c.id.endsWith('-2'))
    expect(new Set(main.map((c) => c.abbr)).size).toBe(88)
    for (const c of main) {
      expect(c.ko).toMatch(/자리$/)
      expect(c.lines.length).toBeGreaterThan(0)
    }
  })

  it('한국천문학회 표기를 쓴다', () => {
    const ko = Object.fromEntries(constellations.map((c) => [c.id, c.ko]))
    expect(ko.Cyg).toBe('백조자리')
    expect(ko.Her).toBe('헤르쿨레스자리')
    expect(ko.Cep).toBe('케페우스자리')
  })
})

describe('행성과 별의 좌표계가 일치한다', () => {
  it('2026년 9월 10일 태양은 사자자리(레굴루스와 데네볼라 사이)에 있다', () => {
    const jd = utToTT(calendarToJd({ year: 2026, month: 9, day: 10 }))
    const earth = heliocentricPosition('earth', jd)
    const sunLon = toSpherical({ x: -earth.x, y: -earth.y, z: -earth.z }).lon
    expect(sunLon).toBeGreaterThan(eclipticLongitude(star(REGULUS)))
    expect(sunLon).toBeLessThan(eclipticLongitude(star(DENEBOLA)))
  })
})
