import { BODIES } from '../data/bodies.js'
import { getNearbyStars } from '../sim/nearbyStars.js'

/** 천체 id 또는 근처 항성 key('star:ID') → 화면 이름 */
export function bodyName(id) {
  if (!id) return null
  return BODIES[id]?.name ?? getNearbyStars().byKey.get(id)?.name ?? id
}
