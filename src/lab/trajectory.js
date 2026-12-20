import { AU_KM, GM_SUN_KM3_S2, SECONDS_PER_DAY } from '../astro/constants.js'
import { heliocentricPosition } from '../astro/ephemeris.js'
import { earthOffsetFromBarycenter, moonOffset } from '../astro/moons.js'
import { bodyOrientation } from '../astro/rotation.js'
import { deltaTSeconds } from '../astro/time.js'
import { DESTINATIONS, EARTH, LAUNCH_SITES } from './parts.js'
import { lambert, propagate } from './twoBody.js'
import { add, angleAbout, clamp, cross, dot, mix, norm, rotate, scale, smoothstep, sub, unit } from './vec.js'

// 지구에서 목적지까지의 비행 경로.
// 실제 예비 설계처럼 원뿔 곡선을 이어 붙인다(patched conics):
//   ① 발사장에서 200 km 대기 궤도로 → ② 지구를 벗어나는 쌍곡선 → ③ 태양 둘레의 람베르트 궤도 → ④ 목적지 쌍곡선
// 달은 태양 대신 지구 둘레의 람베르트 궤도를 쓴다. 위치는 J2000 황도 좌표, km. 시각은 TT 율리우스일.

const DEG = Math.PI / 180
const DAY = SECONDS_PER_DAY
const ECLIPTIC_NORTH = { x: 0, y: 0, z: 1 }
/** 발사에서 대기 궤도까지 걸리는 시간(초)과 그동안 도는 각 */
export const ASCENT_SECONDS = 540
const ASCENT_ANGLE = 18 * DEG
/** 착륙 전 대기 진입·하강에 걸리는 시간(초) */
export const DESCENT_SECONDS = 420
/** 지구와 달이 서로 끌어당기는 범위 등, 두 궤도를 부드럽게 잇는 거리(km) */
const EARTH_BLEND = [8e5, 5e6]
const TARGET_BLEND = [5e5, 4e6]
const MOON_BLEND = [1.2e4, 6.6e4]

export const toUT = (jdTT) => jdTT - deltaTSeconds(jdTT) / DAY

const geoMoon = {}
const shift = {}

/** 태양 중심 위치(km). 지구는 지구–달 질량중심이 아니라 지구 중심이다 */
export function bodyHelio(id, jdTT) {
  const p = heliocentricPosition(id, jdTT, {})
  if (id === 'earth') {
    earthOffsetFromBarycenter(jdTT, moonOffset('moon', jdTT, geoMoon), shift)
    return scale(add(p, shift), AU_KM)
  }
  return scale(p, AU_KM)
}

const moonGeo = (jdTT) => scale(moonOffset('moon', jdTT, {}), AU_KM)

function velocityOf(position, jdTT, stepDays = 0.02) {
  return scale(sub(position(jdTT + stepDays), position(jdTT - stepDays)), 1 / (2 * stepDays * DAY))
}

/** 발사장이 향하는 방향 (지구 중심, 황도 좌표 단위 벡터) */
export function siteDirection(site, jdTT) {
  const { pole, meridian } = bodyOrientation('earth', toUT(jdTT))
  const east = cross(pole, meridian)
  const lat = site.latitude * DEG
  const lon = site.longitude * DEG
  return add(add(scale(meridian, Math.cos(lat) * Math.cos(lon)), east, Math.cos(lat) * Math.sin(lon)), pole, Math.sin(lat))
}

/**
 * 그날의 발사 시각: 발사장이 지구와 함께 돌다가, 가야 할 방향과 발사장을 함께 품는 궤도면의 경사가
 * 발사장에서 낼 수 있는 값에 가장 가까워지는 순간.
 */
function launchWindow(site, dayJd, direction) {
  const { pole } = bodyOrientation('earth', toUT(dayJd))
  const declination = Math.asin(clamp(dot(direction, pole), -1, 1)) / DEG
  const inclination = Math.max(site.minInclination, Math.abs(declination), Math.abs(site.latitude))
  let best = null
  for (let i = 0; i < 288; i++) {
    const jd = dayJd + i / 288
    const plane = planeThrough(siteDirection(site, jd), direction, pole)
    const error = Math.abs(Math.acos(clamp(dot(plane, pole), -1, 1)) / DEG - inclination)
    if (!best || error < best.error - 1e-9) best = { jd, error }
  }
  return { jd: best.jd, inclination, declination }
}

/** 두 방향을 품는 궤도면의 법선. 지구 자전과 같은 쪽으로 도는 것을 고른다 */
function planeThrough(a, b, pole) {
  const n = unit(cross(a, b))
  return dot(n, pole) < 0 ? scale(n, -1) : n
}

/** 발사장에서 대기 궤도를 따라 angle만큼 간 곳에서 엔진을 켤 때까지 걸리는 시간(초) */
function coast(angle) {
  const full = angle < ASCENT_ANGLE + 5 * DEG ? angle + 2 * Math.PI : angle
  const rate = Math.sqrt(EARTH.gm / EARTH.parkingRadius ** 3)
  return { angle: full, seconds: ASCENT_SECONDS + (full - ASCENT_ANGLE) / rate }
}

/** 쌍곡선 근점 상태. direction: 멀리서의 속도 방향, incoming: 들어오는 쪽이면 true */
function hyperbolaPeriapsis(direction, vInfinity, periapsis, gm, normal, incoming) {
  const e = 1 + (periapsis * vInfinity ** 2) / gm
  const asymptote = Math.acos(-1 / e)
  const radial = incoming ? rotate(scale(direction, -1), normal, asymptote) : rotate(direction, normal, -asymptote)
  const speed = Math.sqrt(vInfinity ** 2 + (2 * gm) / periapsis)
  return { r: scale(radial, periapsis), v: scale(cross(normal, radial), speed), speed, asymptote, e }
}

/** 두 천체 사이 람베르트 궤도의 출발·도착 초과 속도. 발사 기회 지도도 이 함수로 그린다 */
export function transferSpeeds(destinationId, departJd, arriveJd, cache) {
  const state = (id, jd) => {
    const key = `${id}|${jd}`
    const hit = cache?.get(key)
    if (hit) return hit
    const value = { r: bodyHelio(id, jd), v: velocityOf((t) => bodyHelio(id, t), jd) }
    cache?.set(key, value)
    return value
  }
  const from = state('earth', departJd)
  const to = state(destinationId, arriveJd)
  const arc = lambert(from.r, to.r, (arriveJd - departJd) * DAY, GM_SUN_KM3_S2, ECLIPTIC_NORTH)
  if (!arc) return null
  return { from, to, arc, departure: sub(arc.v1, from.v), arrival: sub(arc.v2, to.v) }
}

const parkingSpeed = Math.sqrt(EARTH.gm / EARTH.parkingRadius)
/** 대기 궤도에서 초과 속도 v∞로 지구를 벗어나는 데 드는 속도 변화(km/s) */
export const injectionDv = (vInfinity) => Math.sqrt(vInfinity ** 2 + (2 * EARTH.gm) / EARTH.parkingRadius) - parkingSpeed

/** 목적지에서 궤도에 들어가는 데 드는 속도 변화(km/s) */
export function captureDv(destination, vInfinity) {
  const rp = destination.periapsis * destination.radius
  const ra = destination.apoapsis * destination.radius
  return (
    Math.sqrt(vInfinity ** 2 + (2 * destination.gm) / rp) -
    Math.sqrt(destination.gm * (2 / rp - 2 / (rp + ra)))
  )
}

/**
 * 비행 계획을 세운다.
 * @param {{destination:string, mission:'flyby'|'orbit'|'land', site:string, launchDay:number, tofDays:number}} options
 *   launchDay는 발사일 0시(UT)의 율리우스일
 * @returns 비행 계획 (궤도를 찾지 못하면 null)
 */
export function planFlight({ destination: destinationId, mission, site: siteId, launchDay, tofDays }) {
  const destination = DESTINATIONS[destinationId]
  const site = LAUNCH_SITES[siteId]
  const arriveJd = launchDay + 0.5 + tofDays
  const build = destinationId === 'moon' ? planMoon : planPlanet
  const path = build(destinationId, site, launchDay, arriveJd)
  if (!path) return null

  const vInfinity = norm(path.arrivalVelocity)
  const direction = unit(path.arrivalVelocity)
  // 도착 궤도면: 들어오는 방향을 품으면서 황도 북쪽에 가장 가까운 법선
  const normal = unit(sub(ECLIPTIC_NORTH, scale(direction, dot(ECLIPTIC_NORTH, direction))))
  const periapsis = mission === 'land' ? destination.radius : destination.periapsis * destination.radius
  const arrival = hyperbolaPeriapsis(direction, vInfinity, periapsis, destination.gm, normal, true)
  const plan = {
    destination: destinationId,
    mission,
    site: siteId,
    ...path,
    arriveJd,
    vInfinityArrival: vInfinity,
    arrival,
    arrivalSpeed: arrival.speed,
    captureDv: captureDv(destination, vInfinity),
  }
  if (mission === 'orbit') {
    const ra = destination.apoapsis * destination.radius
    const a = (periapsis + ra) / 2
    plan.orbit = { r: arrival.r, v: scale(unit(arrival.v), Math.sqrt(destination.gm * (2 / periapsis - 1 / a))) }
    plan.orbitPeriodDays = (2 * Math.PI * Math.sqrt(a ** 3 / destination.gm)) / DAY
  }
  if (mission === 'flyby') {
    // 중력에 휘어 나간 뒤의 새 궤도 (스윙바이)
    const outgoing = scale(rotate(direction, normal, 2 * arrival.asymptote - Math.PI), vInfinity)
    plan.after = { r: path.targetAtArrival.r, v: add(path.targetAtArrival.v, outgoing) }
  }
  return plan
}

function planPlanet(destinationId, site, launchDay, arriveJd) {
  const cache = new Map()
  const rough = transferSpeeds(destinationId, launchDay + 0.5, arriveJd, cache)
  if (!rough) return null
  const window = launchWindow(site, launchDay, unit(rough.departure))
  const launchJd = window.jd
  const { pole } = bodyOrientation('earth', toUT(launchJd))
  const siteDir = siteDirection(site, launchJd)
  let injectJd = launchJd + 0.04
  let solution = null
  let normal = null
  let escape = null
  let burnAngle = 0
  // 엔진을 켜는 시각에 따라 궤도가 조금 달라지므로 두 번 맞춘다
  for (let i = 0; i < 2; i++) {
    solution = transferSpeeds(destinationId, injectJd, arriveJd, cache)
    if (!solution) return null
    const direction = unit(solution.departure)
    normal = planeThrough(siteDir, direction, pole)
    escape = hyperbolaPeriapsis(direction, norm(solution.departure), EARTH.parkingRadius, EARTH.gm, normal, false)
    const { angle, seconds } = coast(angleAbout(siteDir, unit(escape.r), normal))
    burnAngle = angle
    injectJd = launchJd + seconds / DAY
  }
  const vInfinity = norm(solution.departure)
  return {
    center: 'sun',
    launchJd,
    injectJd,
    burnAngle,
    normal,
    siteDir,
    inclination: window.inclination,
    escape,
    transfer: { r: solution.from.r, v: solution.arc.v1 },
    vInfinityDeparture: vInfinity,
    c3: vInfinity ** 2,
    injectionDv: injectionDv(vInfinity),
    arrivalVelocity: solution.arrival,
    targetAtArrival: solution.to,
  }
}

function planMoon(_, site, launchDay, arriveJd) {
  const moon = { r: moonGeo(arriveJd), v: velocityOf(moonGeo, arriveJd) }
  const direction = unit(moon.r)
  const window = launchWindow(site, launchDay, direction)
  const launchJd = window.jd
  const { pole } = bodyOrientation('earth', toUT(launchJd))
  const siteDir = siteDirection(site, launchJd)
  const normal = planeThrough(siteDir, direction, pole)
  const toMoon = angleAbout(siteDir, direction, normal)
  let best = null
  // 달까지 도는 각을 바꿔 가며 속도 변화가 가장 작은 출발점을 찾는다
  for (let sweep = 140; sweep <= 179; sweep += 1) {
    const start = (toMoon - sweep * DEG + 4 * Math.PI) % (2 * Math.PI)
    const { angle, seconds } = coast(start)
    const injectJd = launchJd + seconds / DAY
    const radial = rotate(siteDir, normal, angle)
    const r = scale(radial, EARTH.parkingRadius)
    const arc = lambert(r, moon.r, (arriveJd - injectJd) * DAY, EARTH.gm, normal)
    if (!arc) continue
    const dv = norm(sub(arc.v1, scale(cross(normal, radial), parkingSpeed)))
    if (!best || dv < best.dv) best = { dv, injectJd, angle, r, arc }
  }
  if (!best) return null
  return {
    center: 'earth',
    launchJd,
    injectJd: best.injectJd,
    burnAngle: best.angle,
    normal,
    siteDir,
    inclination: window.inclination,
    escape: null,
    transfer: { r: best.r, v: best.arc.v1 },
    vInfinityDeparture: 0,
    c3: dot(best.arc.v1, best.arc.v1) - (2 * EARTH.gm) / EARTH.parkingRadius,
    injectionDv: best.dv,
    arrivalVelocity: sub(best.arc.v2, moon.v),
    targetAtArrival: moon,
  }
}

/** 발사에서 대기 궤도까지: 지구 중심 위치(km) */
function ascentPosition(plan, seconds) {
  const { normal, siteDir } = plan
  if (seconds <= 0) return scale(siteDirection(LAUNCH_SITES[plan.site], plan.launchJd + seconds / DAY), EARTH.radius)
  const total = (plan.injectJd - plan.launchJd) * DAY
  if (seconds < ASCENT_SECONDS) {
    // 멈춘 상태에서 곧게 오르기 시작해 점점 눕는다 (중력 선회). 1분에 약 10 km, 5분에 약 130 km
    const t = seconds / ASCENT_SECONDS
    const height = (EARTH.parkingRadius - EARTH.radius) * (1 - (1 - t ** 1.7) ** 2.2)
    return scale(rotate(siteDir, normal, ASCENT_ANGLE * t ** 2.4), EARTH.radius + height)
  }
  const s = (seconds - ASCENT_SECONDS) / (total - ASCENT_SECONDS)
  return scale(rotate(siteDir, normal, ASCENT_ANGLE + (plan.burnAngle - ASCENT_ANGLE) * Math.min(s, 1)), EARTH.parkingRadius)
}

/**
 * 시각 jdTT의 우주선 위치.
 * @returns {{phase: 'ready'|'ascent'|'parking'|'cruise'|'orbit'|'landed'|'departed', helio, earth, target}}
 *   모두 태양 중심 위치(km)
 */
export function craftPosition(plan, jdTT) {
  const earth = bodyHelio('earth', jdTT)
  const target = plan.destination === 'moon' ? add(earth, moonGeo(jdTT)) : bodyHelio(plan.destination, jdTT)
  const sinceLaunch = (jdTT - plan.launchJd) * DAY
  if (jdTT <= plan.injectJd) {
    const phase = sinceLaunch <= 0 ? 'ready' : sinceLaunch < ASCENT_SECONDS ? 'ascent' : 'parking'
    return { phase, helio: add(earth, ascentPosition(plan, sinceLaunch)), earth, target }
  }

  const destination = DESTINATIONS[plan.destination]
  const toArrival = (jdTT - plan.arriveJd) * DAY
  if (toArrival > 0 && plan.mission === 'orbit') {
    const { r } = propagate(plan.orbit.r, plan.orbit.v, toArrival, destination.gm)
    return { phase: 'orbit', helio: add(target, r), earth, target }
  }
  if (toArrival > 0 && plan.mission === 'land') {
    return { phase: 'landed', helio: add(target, landedOffset(plan, jdTT)), earth, target }
  }

  const aroundSun = plan.center === 'sun'
  const gm = aroundSun ? GM_SUN_KM3_S2 : EARTH.gm
  const origin = aroundSun ? { x: 0, y: 0, z: 0 } : earth
  const leg = toArrival > 0 ? plan.after : plan.transfer
  const since = toArrival > 0 ? toArrival : (jdTT - plan.injectJd) * DAY
  let helio = add(origin, propagate(leg.r, leg.v, since, gm).r)

  if (plan.escape && toArrival <= 0) {
    const local = propagate(plan.escape.r, plan.escape.v, (jdTT - plan.injectJd) * DAY, EARTH.gm).r
    const w = smoothstep(...EARTH_BLEND, norm(local))
    if (w < 1) helio = mix(add(earth, local), helio, w)
  }
  const [near, far] = plan.destination === 'moon' ? MOON_BLEND : TARGET_BLEND
  if (Math.abs(toArrival) * Math.max(plan.vInfinityArrival, 0.5) < far * 3) {
    const local = arrivalPosition(plan, toArrival, destination.gm)
    const w = smoothstep(near, far, norm(local))
    if (w < 1) helio = mix(add(target, local), helio, w)
  }
  return { phase: toArrival > 0 ? 'departed' : 'cruise', helio, earth, target }
}

/** 착륙한 자리는 천체와 함께 돈다 */
/**
 * 목적지 중심 위치(km). 착륙할 때는 마지막 하강 구간에서 쌍곡선을 벗어나 속도를 줄인다:
 * 옆 방향 움직임은 잦아들고 높이는 부드럽게 0이 된다.
 */
function arrivalPosition(plan, toArrival, gm) {
  const free = (seconds) => propagate(plan.arrival.r, plan.arrival.v, seconds, gm).r
  if (plan.mission !== 'land' || toArrival < -DESCENT_SECONDS) return free(toArrival)
  const left = Math.max(-toArrival / DESCENT_SECONDS, 0)
  const { radius } = DESTINATIONS[plan.destination]
  const height = (norm(free(toArrival)) - radius) * smoothstep(0, 1, left)
  return scale(unit(free(-DESCENT_SECONDS * (0.75 + 0.25 * left ** 4))), radius + Math.max(height, 0))
}

function landedOffset(plan, jdTT) {
  const frame = (jd) => {
    const { pole, meridian } = bodyOrientation(plan.destination, toUT(jd))
    return [meridian, cross(pole, meridian), pole]
  }
  if (!plan.landingSite) {
    const site = arrivalPosition(plan, 0, DESTINATIONS[plan.destination].gm)
    plan.landingSite = frame(plan.arriveJd).map((axis) => dot(axis, site))
  }
  const axes = frame(jdTT)
  return plan.landingSite.reduce((sum, value, i) => add(sum, axes[i], value), { x: 0, y: 0, z: 0 })
}
