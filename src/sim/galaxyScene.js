import { eclipticToScene } from '../astro/frames.js'
import { GALAXY_RADIUS_KPC, KPC_AU, galacticCenterEclipticAU, galacticToEcliptic, galacticVector } from '../astro/galaxy.js'
import { LIGHT_YEAR_AU } from '../astro/stars.js'
import { sceneDistance, toScene } from './scale.js'

// 우리 은하를 씬에 놓을 때 쓰는 값: 선택·자동 비행용 key, 은하 중심 씬 좌표, 은하가 보이기 시작하는 거리.

export const GALAXY_KEY = 'milkyway'
export const isGalaxyKey = (id) => id === GALAXY_KEY

const centerCache = new Map()

/** 은하 중심(궁수자리 A*)의 씬 좌표 */
export function galaxyScenePosition(scaleMode) {
  let p = centerCache.get(scaleMode)
  if (!p) {
    p = toScene(galacticCenterEclipticAU(), scaleMode)
    centerCache.set(scaleMode, p)
  }
  return p
}

/** 은하 원반 반지름의 씬 길이 */
export const galaxySceneRadius = (scaleMode) => sceneDistance(GALAXY_RADIUS_KPC * KPC_AU, scaleMode)

/** 은경·은위(도) → 씬 좌표 단위 벡터 */
export function galacticDirectionScene(lDeg, bDeg, out = {}) {
  galacticVector(lDeg, bDeg, out)
  galacticToEcliptic(out, out)
  return eclipticToScene(out, out)
}

// 태양에서 이 거리보다 멀어지면 천구의 은하수·별 대신 3D 은하 모형이 보인다
export const GALAXY_FADE_START_AU = 1_500 * LIGHT_YEAR_AU
export const GALAXY_FADE_END_AU = 8_000 * LIGHT_YEAR_AU

/** 카메라의 태양 거리(실제 AU) → 3D 은하 모형의 불투명도 0–1 (천구는 1 − 이 값) */
export function galaxyVisibility(distanceAU) {
  const t = Math.min(Math.max((distanceAU - GALAXY_FADE_START_AU) / (GALAXY_FADE_END_AU - GALAXY_FADE_START_AU), 0), 1)
  return t * t * (3 - 2 * t)
}
