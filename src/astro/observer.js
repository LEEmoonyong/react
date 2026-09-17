import {
  AstroTime,
  Body,
  Equator,
  Horizon,
  HorizonFromVector,
  Observer,
  RotateVector,
  Rotation_EQJ_HOR,
  SearchAltitude,
  SearchHourAngle,
  SearchRiseSet,
  Vector,
} from 'astronomy-engine'
import { JD_J2000 } from './constants.js'
import { heliocentricPosition } from './ephemeris.js'
import { eclipticToEquatorial } from './frames.js'
import { DEG } from './math.js'
import { earthOffsetFromBarycenter, moonOffset } from './moons.js'
import { utToTT } from './time.js'

// 지표면 관측: 지구 위 한 지점에서 본 천체의 고도·방위각, 뜨고 지는 시각.
// 해·달·행성·명왕성은 astronomy-engine의 시태양 위치(광행차 포함)와 대기 굴절(표준 대기)을 쓴다.
// 서울의 일출·일몰·시민박명은 한국천문연구원 발표값과 분 단위로 같다 (테스트 참고).
//
// 방위각은 북쪽 0°에서 동쪽으로 잰다. 고도는 지평선 0°, 천정 90°.

const AE_BODY = {
  sun: Body.Sun,
  moon: Body.Moon,
  mercury: Body.Mercury,
  venus: Body.Venus,
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
  uranus: Body.Uranus,
  neptune: Body.Neptune,
  pluto: Body.Pluto,
}

/** 뜨고 지는 시각을 계산할 수 있는 천체 */
export const RISE_SET_IDS = Object.keys(AE_BODY)

const timeOf = (jdUT) => new AstroTime(jdUT - JD_J2000)
const jdOf = (astroTime) => (astroTime ? astroTime.ut + JD_J2000 : null)

/** @param {{latitude:number, longitude:number, height?:number}} site 위도·경도(도, 동경 +), 해발 고도(m) */
export function makeObserver(site) {
  return new Observer(site.latitude, site.longitude, site.height ?? 0)
}

/** 지구 중심에서 본 J2000 적도 방향 (AU). astronomy-engine이 모르는 천체용 */
function geocentricEquatorial(id, jdUT) {
  const jdTT = utToTT(jdUT)
  const body = heliocentricPosition(id, jdTT)
  const emb = heliocentricPosition('earth', jdTT)
  const shift = earthOffsetFromBarycenter(jdTT, moonOffset('moon', jdTT))
  return eclipticToEquatorial({ x: body.x - emb.x - shift.x, y: body.y - emb.y - shift.y, z: body.z - emb.z - shift.z })
}

/**
 * 고도·방위각(도).
 * @param {boolean} [refraction] true면 표준 대기 굴절을 더한다 (지평선 부근에서 약 0.5° 떠 보인다)
 */
export function horizontalPosition(id, jdUT, observer, refraction = true) {
  const time = timeOf(jdUT)
  const mode = refraction ? 'normal' : null
  const aeBody = AE_BODY[id]
  if (aeBody) {
    const eq = Equator(aeBody, time, observer, true, true)
    const hor = Horizon(time, observer, eq.ra, eq.dec, mode)
    return { altitude: hor.altitude, azimuth: hor.azimuth }
  }
  const v = geocentricEquatorial(id, jdUT)
  const rotated = RotateVector(Rotation_EQJ_HOR(time, observer), new Vector(v.x, v.y, v.z, time))
  const sphere = HorizonFromVector(rotated, mode)
  return { altitude: sphere.lat, azimuth: sphere.lon }
}

/**
 * 하루(dayStartJdUT부터 24시간) 동안 뜨는·남중·지는 시각 (JD, UT). 그날 없으면 null.
 * 뜨고 지는 시각은 천체 윗가장자리가 굴절을 포함해 지평선에 닿는 때다.
 */
export function riseTransitSet(id, observer, dayStartJdUT) {
  const aeBody = AE_BODY[id]
  if (!aeBody) return null
  const start = timeOf(dayStartJdUT)
  const end = dayStartJdUT + 1
  const within = (jd) => (jd !== null && jd < end ? jd : null)
  const transit = SearchHourAngle(aeBody, observer, 0, start)
  return {
    rise: within(jdOf(SearchRiseSet(aeBody, observer, +1, start, 1))),
    transit: within(jdOf(transit.time)),
    transitAltitude: transit.hor.altitude,
    set: within(jdOf(SearchRiseSet(aeBody, observer, -1, start, 1))),
  }
}

/** 태양 고도가 altitudeDeg(음수)를 지나는 새벽·저녁 시각 (박명: −6° 시민, −12° 항해, −18° 천문) */
export function twilight(observer, dayStartJdUT, altitudeDeg) {
  const start = timeOf(dayStartJdUT)
  return {
    morning: jdOf(SearchAltitude(Body.Sun, observer, +1, start, 1, altitudeDeg)),
    evening: jdOf(SearchAltitude(Body.Sun, observer, -1, start, 1, altitudeDeg)),
  }
}

/**
 * 씬 좌표(J2000 황도 기준, (x, z, −y) 축) → 관측지 지평 좌표 씬 벡터로 돌리는 3×3 행렬 (행 우선).
 * 지평 좌표 씬 축: +Y 천정, −Z 북쪽, +X 동쪽.
 * 세차·장동·지구 자전이 들어 있어 시간이 흐르면 하늘이 돈다.
 */
export function skyMatrix(jdUT, observer) {
  // astronomy-engine 회전: 적도(J2000) → 지평(x 북, y 서, z 천정). rot[i][j]는 열 우선이라 v' = Σ rot[j][i] v_j
  const rot = Rotation_EQJ_HOR(timeOf(jdUT), observer).rot
  const eqjToHor = (v) => ({
    x: rot[0][0] * v.x + rot[1][0] * v.y + rot[2][0] * v.z,
    y: rot[0][1] * v.x + rot[1][1] * v.y + rot[2][1] * v.z,
    z: rot[0][2] * v.x + rot[1][2] * v.y + rot[2][2] * v.z,
  })
  // 씬 기저 벡터를 하나씩 돌려 열을 만든다
  const column = (sx, sy, sz) => {
    const ecliptic = { x: sx, y: -sz, z: sy } // 씬 (x, z, −y)의 역변환
    const hor = eqjToHor(eclipticToEquatorial(ecliptic))
    return { x: -hor.y, y: hor.z, z: -hor.x } // 지평 (북, 서, 천정) → 씬 (동, 천정, −북)
  }
  const cx = column(1, 0, 0)
  const cy = column(0, 1, 0)
  const cz = column(0, 0, 1)
  return [
    [cx.x, cy.x, cz.x],
    [cx.y, cy.y, cz.y],
    [cx.z, cy.z, cz.z],
  ]
}

/** 고도·방위각(도) → 지평 좌표 씬 단위 벡터 */
export function horizontalToScene(altitude, azimuth, out = {}) {
  const alt = altitude * DEG
  const az = azimuth * DEG
  out.x = Math.cos(alt) * Math.sin(az)
  out.y = Math.sin(alt)
  out.z = -Math.cos(alt) * Math.cos(az)
  return out
}
