import { BODIES } from '../data/bodies.js'
import { isShipKey, missionOf } from '../lab/labStore.js'
import { GALAXY_KEY } from '../sim/galaxyScene.js'
import { planetDisplayName } from '../sim/exoplanetScene.js'
import { getNearbyStars } from '../sim/nearbyStars.js'

/** 천체 id, 근처 항성 key('star:ID'), 은하 key → 화면 이름 */
export function bodyName(id) {
  if (!id) return null
  if (id === GALAXY_KEY) return '우리 은하 중심'
  if (isShipKey(id)) return missionOf(id)?.design.name ?? null
  const planet = getNearbyStars().planetByKey.get(id)
  if (planet) return planetDisplayName(planet)
  return BODIES[id]?.name ?? getNearbyStars().byKey.get(id)?.name ?? id
}
