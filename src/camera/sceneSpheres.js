import { BODIES, BODY_IDS } from '../data/bodies.js'
import { bodyPositions } from '../sim/bodyPositions.js'
import { sceneRadius } from '../sim/scale.js'

const ORIGIN = { x: 0, y: 0, z: 0 }

/** 지금 프레임의 천체 구(씬 좌표 중심·반지름, 위성이면 모행성). 비행 속도·충돌·조준·라벨에 쓴다 */
export function sceneSpheres(scaleMode) {
  return BODY_IDS.map((id) => ({
    id,
    parent: BODIES[id].parent ?? null,
    center: id === 'sun' ? ORIGIN : bodyPositions.get(id),
    radius: sceneRadius(BODIES[id].radiusKm, scaleMode),
  }))
}
