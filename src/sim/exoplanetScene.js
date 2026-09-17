import { orbitPlanePoint, planetSkyPosition, planetSkyPositionAtEccentric, skyToEcliptic } from '../astro/exoplanets.js'
import { getNearbyStars, starScenePosition } from './nearbyStars.js'
import { sceneDistance, sceneRadius } from './scale.js'

// 외계행성의 씬 좌표. 주인 별 위치에 별 기준 오프셋을 더한다.
// 오프셋은 태양계 행성과 같은 거리 압축(sceneDistance)을 거쳐, 교육용 스케일에서도 별 둘레에 퍼져 보인다.

const EARTH_RADIUS_KM = 6371
const sky = {}
const ecliptic = {}

/** 하늘 좌표(AU) → 주인 별 기준 씬 오프셋 */
function skyToLocalScene(skyPoint, system, mode, out) {
  skyToEcliptic(skyPoint, system.basis, ecliptic)
  const r = Math.hypot(ecliptic.x, ecliptic.y, ecliptic.z)
  const k = r > 0 ? sceneDistance(r, mode) / r : 0
  out.x = ecliptic.x * k
  out.y = ecliptic.z * k
  out.z = -ecliptic.y * k
  return out
}

/** 행성의 주인 별 기준 씬 오프셋 */
export function planetLocalScene(planet, system, mode, jdTT, out = {}) {
  return skyToLocalScene(planetSkyPosition(planet, jdTT, sky), system, mode, out)
}

/** 행성 key → 씬 좌표 (목록을 불러오기 전이면 null) */
export function planetScenePosition(key, mode, jdTT, out = {}) {
  const { planetByKey, systemById } = getNearbyStars()
  const planet = planetByKey.get(key)
  const system = planet && systemById.get(planet.systemId)
  const host = system && starScenePosition(system.starKey, mode)
  if (!host) return null
  planetLocalScene(planet, system, mode, jdTT, out)
  out.x += host.x
  out.y += host.y
  out.z += host.z
  return out
}

// 교육용 스케일에서 외계행성 궤도는 태양계보다 훨씬 작게 압축되므로(0.01–0.1 AU) 행성 구를 태양계 행성의 1/4로 그린다
const EDUCATIONAL_PLANET_FACTOR = 0.25

/** 행성 반지름의 씬 길이 (반지름을 모르면 지구 크기) */
export const planetSceneRadius = (planet, mode) =>
  sceneRadius((planet.radiusEarth ?? 1) * EARTH_RADIUS_KM, mode) * (mode === 'real' ? 1 : EDUCATIONAL_PLANET_FACTOR)

/** 궤도선 점(주인 별 기준 씬 오프셋 배열) */
export function planetOrbitPoints(planet, system, mode, segments = 160) {
  const points = []
  for (let k = 0; k <= segments; k++) {
    const p = skyToLocalScene(planetSkyPositionAtEccentric(planet, (k / segments) * 2 * Math.PI, sky), system, mode, {})
    points.push([p.x, p.y, p.z])
  }
  return points
}

/** 궤도면(기울기 inclinationDeg)에 놓인 반지름 radiusAU 원 (생명 가능 지대 경계) */
export function orbitPlaneCircle(radiusAU, inclinationDeg, system, mode, segments = 160) {
  const points = []
  for (let k = 0; k <= segments; k++) {
    const p = skyToLocalScene(orbitPlanePoint(radiusAU, (k / segments) * 2 * Math.PI, inclinationDeg, sky), system, mode, {})
    points.push([p.x, p.y, p.z])
  }
  return points
}

/** 행성계 전체가 들어가는 씬 반지름 (가장 바깥 행성의 원점 거리) */
export function systemSceneExtent(system, mode) {
  const outer = Math.max(0, ...system.planets.map((planet) => planet.aAU * (1 + planet.e)))
  return sceneDistance(outer, mode)
}

/** 화면 이름: "트라피스트-1 e" */
export function planetDisplayName(planet) {
  const { systemById, byKey } = getNearbyStars()
  const system = systemById.get(planet.systemId)
  const host = system && byKey.get(system.starKey)
  return `${host?.name ?? system?.host ?? ''} ${planet.letter}`.trim()
}
