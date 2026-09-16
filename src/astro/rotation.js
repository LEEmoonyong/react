import { Body, MakeTime, RotationAxis } from 'astronomy-engine'
import { ROTATION_MODELS } from '../data/rotationModels.js'
import { JD_J2000 } from './constants.js'
import { osculatingElements } from './ephemeris.js'
import { equatorialToEcliptic } from './frames.js'
import { DEG, RAD, normalizeDeg180, normalizeDeg360 } from './math.js'
import { utToTT } from './time.js'

// 천체의 자전축 방향과 자전각. IAU WGCCRE 모델을 따른다.
// 자전축 기울기만으로는 계절의 시기를 알 수 없고, 자전축이 가리키는 방향이 필요하다.

const AE_BODY = {
  sun: Body.Sun,
  mercury: Body.Mercury,
  venus: Body.Venus,
  earth: Body.Earth, // 세차·장동을 반영한 자전축, 자전각은 UT 기준
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
  uranus: Body.Uranus,
  neptune: Body.Neptune,
  pluto: Body.Pluto,
  moon: Body.Moon, // 칭동을 반영한 IAU 모델, 늘 같은 면이 지구를 향한다(조석 고정)
}

const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z

/**
 * IAU 정의로 천체의 방향을 만든다.
 * 본초자오선은 교점 Q(천체 적도와 J2000 적도가 만나는 곳, 적경 ra0 + 90도)에서
 * 자전축 북극 기준 동쪽으로 W만큼 돌아간 곳에 있다.
 * @returns {{pole, meridian, east, spinDeg}} J2000 황도 좌표 단위 벡터
 *   pole: 자전축 북극, meridian: 경도 0도, east: 경도 +90도
 */
export function orientationFromIau(ra0Deg, dec0Deg, wDeg) {
  const ra = ra0Deg * DEG
  const dec = dec0Deg * DEG
  const w = wDeg * DEG
  const pole = { x: Math.cos(dec) * Math.cos(ra), y: Math.cos(dec) * Math.sin(ra), z: Math.sin(dec) }
  const node = { x: -Math.sin(ra), y: Math.cos(ra), z: 0 }
  const poleCrossNode = cross(pole, node)
  const meridian = {
    x: node.x * Math.cos(w) + poleCrossNode.x * Math.sin(w),
    y: node.y * Math.cos(w) + poleCrossNode.y * Math.sin(w),
    z: node.z * Math.cos(w) + poleCrossNode.z * Math.sin(w),
  }
  const east = cross(pole, meridian)
  return {
    pole: equatorialToEcliptic(pole),
    meridian: equatorialToEcliptic(meridian),
    east: equatorialToEcliptic(east),
    spinDeg: normalizeDeg360(wDeg),
  }
}

function iauAngles(id, jdUT) {
  const aeBody = AE_BODY[id]
  if (aeBody) {
    const axis = RotationAxis(aeBody, MakeTime(jdUT - JD_J2000))
    return { ra0: axis.ra * 15, dec0: axis.dec, w: axis.spin }
  }
  const model = ROTATION_MODELS[id]
  if (model) {
    const d = utToTT(jdUT) - JD_J2000
    const T = d / 36_525
    return { ra0: model.ra0 + (model.ra1 ?? 0) * T, dec0: model.dec0 + (model.dec1 ?? 0) * T, w: model.W0 + model.Wdot * d }
  }
  throw new Error(`자전 모델이 없는 천체: ${id}`)
}

/** 천체의 자전축과 본초자오선 방향 (J2000 황도 좌표) */
export function bodyOrientation(id, jdUT) {
  const { ra0, dec0, w } = iauAngles(id, jdUT)
  return orientationFromIau(ra0, dec0, w)
}

/** 자전 속도(도/일). IAU 북극 기준으로 음수면 역자전이다 */
export function spinRateDegPerDay(id, jdUT) {
  const step = 0.001
  return normalizeDeg180(iauAngles(id, jdUT + step).w - iauAngles(id, jdUT).w) / step
}

/**
 * 자전축 기울기(도): 자전 각속도 방향과 공전 궤도면 법선 사이의 각.
 * 90도보다 크면 공전과 반대로 도는 역자전이다 (금성 약 177도, 천왕성 약 98도).
 */
export function obliquityDeg(id, jdUT) {
  const { pole } = bodyOrientation(id, jdUT)
  const sign = Math.sign(spinRateDegPerDay(id, jdUT))
  const { I, Omega } = osculatingElements(id, utToTT(jdUT))
  const i = I * DEG
  const o = Omega * DEG
  const orbitNormal = { x: Math.sin(i) * Math.sin(o), y: -Math.sin(i) * Math.cos(o), z: Math.cos(i) }
  return Math.acos(Math.min(1, Math.max(-1, sign * dot(pole, orbitNormal)))) * RAD
}
