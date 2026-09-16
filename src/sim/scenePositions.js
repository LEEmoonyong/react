import { heliocentricPosition } from '../astro/ephemeris.js'
import { earthOffsetFromBarycenter, moonOffset } from '../astro/moons.js'
import { BODIES, HELIO_IDS, MOON_IDS } from '../data/bodies.js'
import { sceneMoonOffset, toScene } from './scale.js'

// 천체의 씬 좌표를 한 번에 계산한다. SimulationDriver가 매 프레임 부른다.
// 위성은 모행성 씬 위치 + 스케일에 맞춘 오프셋이다. 태양 중심 거리를 제곱근으로 압축하는
// 교육용 스케일에서 위성 거리를 따로 압축하지 않으면 달이 지구 안에 묻히기 때문이다.

const helio = {}
const offset = {}
const shift = {}
const local = {}

/** @param {Map<string, {x,y,z}>} positions 채울 씬 좌표 */
export function updateScenePositions(jdTT, scaleMode, positions) {
  for (const id of HELIO_IDS) {
    heliocentricPosition(id, jdTT, helio)
    if (id === 'earth') {
      // 행성 위치 계산은 지구–달 질량중심을 주므로 지구 중심으로 옮긴다 (약 4,670 km)
      earthOffsetFromBarycenter(jdTT, moonOffset('moon', jdTT, offset), shift)
      helio.x += shift.x
      helio.y += shift.y
      helio.z += shift.z
    }
    toScene(helio, scaleMode, positions.get(id))
  }

  for (const id of MOON_IDS) {
    const { parent } = BODIES[id]
    const base = positions.get(parent)
    const out = positions.get(id)
    sceneMoonOffset(moonOffset(id, jdTT, offset), BODIES[parent].radiusKm, scaleMode, local)
    out.x = base.x + local.x
    out.y = base.y + local.y
    out.z = base.z + local.z
  }
  return positions
}
