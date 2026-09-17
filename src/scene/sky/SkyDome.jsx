import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { LIGHT_YEAR_AU } from '../../astro/stars.js'
import { groundState } from '../../sim/groundState.js'
import { useNearbyStars } from '../../sim/nearbyStars.js'
import { sceneToRealAU } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'
import CelestialLines from './CelestialLines.jsx'
import ConstellationLines from './ConstellationLines.jsx'
import MilkyWay from './MilkyWay.jsx'
import StarField from './StarField.jsx'

// 별은 무한히 멀리 있으므로 천구 전체를 카메라 위치에 붙여 둔다 (비행해도 시차가 없다).
// 지표면 관측 모드에서는 관측지 기준으로 천구를 돌린다.
// 항성 확장 단계에서 실제 3D 위치로 바뀐다.
const CONSTELLATION_LIMIT_AU = 10 * LIGHT_YEAR_AU
const scratch = {}

export default function SkyDome() {
  const group = useRef(null)
  const showConstellations = useSimStore((state) => state.showConstellations)
  const showCelestialLines = useSimStore((state) => state.showCelestialLines)
  const constellationGroup = useRef(null)
  // 근처 항성을 3D로 그리고 있으면 그 별들은 천구에서 뺀다 (지표면 관측에서는 천구에 모두 그린다)
  const showNearbyStars = useSimStore((state) => state.showNearbyStars && state.cameraMode !== 'ground')
  const { hips } = useNearbyStars()
  const excludeHips = showNearbyStars && hips.size > 0 ? hips : null

  useFrame(({ camera }) => {
    if (!group.current) return
    group.current.position.copy(camera.position)
    // 지표면 관측 중에는 천구를 관측지의 지평 좌표로 돌린다 (지구 자전에 따라 하늘이 돈다)
    if (useSimStore.getState().cameraMode === 'ground') group.current.quaternion.copy(groundState.skyQuaternion)
    else group.current.quaternion.identity()
    // 별자리 모양은 태양에서 본 모습이다. 태양에서 멀리 벗어나면 가까운 별이 옮겨 가 맞지 않으므로 감춘다
    if (constellationGroup.current) {
      const real = sceneToRealAU(camera.position, useSimStore.getState().scaleMode, scratch)
      constellationGroup.current.visible = Math.hypot(real.x, real.y, real.z) < CONSTELLATION_LIMIT_AU
    }
  })

  return (
    <group ref={group}>
      <MilkyWay />
      <StarField excludeHips={excludeHips} />
      <group ref={constellationGroup}>{showConstellations && <ConstellationLines />}</group>
      {showCelestialLines && <CelestialLines />}
    </group>
  )
}
