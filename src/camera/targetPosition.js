import { BODIES } from '../data/bodies.js'
import { isShipKey } from '../lab/labStore.js'
import { shipStates } from '../lab/shipScene.js'
import { shipSceneSize } from '../lab/shipSize.js'
import { bodyPositions } from '../sim/bodyPositions.js'
import { planetSceneRadius, planetScenePosition } from '../sim/exoplanetScene.js'
import { galaxySceneRadius, galaxyScenePosition, isGalaxyKey } from '../sim/galaxyScene.js'
import { getNearbyStars, isPlanetKey, isStarKey, starSceneRadius, starScenePosition } from '../sim/nearbyStars.js'
import { sceneRadius } from '../sim/scale.js'
import { simClock } from '../sim/simClock.js'

// 고를 수 있는 모든 대상(태양계 천체·근처 항성·외계행성·우리 은하·실험실 우주선)의 지금 씬 위치와 반지름.
// 궤도 카메라의 자동 비행과 자유 비행의 조준·목표 표시가 함께 쓴다.

const ORIGIN = { x: 0, y: 0, z: 0 }
const planetScratch = {}

/** 대상 id → 씬 좌표 {x, y, z} (모르는 id면 null). 반환값은 다음 호출 때 바뀔 수 있다 */
export function targetScenePosition(id, scaleMode) {
  if (!id) return null
  if (id === 'sun') return ORIGIN
  if (isShipKey(id)) return shipStates.get(id)?.position ?? null
  if (isStarKey(id)) return starScenePosition(id, scaleMode)
  if (isGalaxyKey(id)) return galaxyScenePosition(scaleMode)
  if (isPlanetKey(id)) return planetScenePosition(id, scaleMode, simClock.jdTT, planetScratch)
  return bodyPositions.get(id) ?? null
}

/** 대상의 씬 반지름 (표면까지 거리 계산용) */
export function targetSceneRadius(id, scaleMode) {
  const body = BODIES[id]
  if (body) return sceneRadius(body.radiusKm, scaleMode)
  if (isShipKey(id)) return shipSceneSize(scaleMode) / 2
  if (isStarKey(id)) return starSceneRadius(id, scaleMode)
  if (isGalaxyKey(id)) return galaxySceneRadius(scaleMode) * 0.02
  const planet = getNearbyStars().planetByKey.get(id)
  return planet ? planetSceneRadius(planet, scaleMode) : 0
}
