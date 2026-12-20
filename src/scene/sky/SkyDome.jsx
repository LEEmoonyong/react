import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Quaternion, Vector3 } from 'three'
import { LIGHT_YEAR_AU } from '../../astro/stars.js'
import { galaxyVisibility } from '../../sim/galaxyScene.js'
import { groundState, starVisibility } from '../../sim/groundState.js'
import { useNearbyStars } from '../../sim/nearbyStars.js'
import { sceneToRealAU } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'
import CelestialLines from './CelestialLines.jsx'
import ConstellationLines from './ConstellationLines.jsx'
import GalacticLines from './GalacticLines.jsx'
import MilkyWay from './MilkyWay.jsx'
import StarField from './StarField.jsx'

// 별은 무한히 멀리 있으므로 천구 전체를 카메라 위치에 붙여 둔다 (비행해도 시차가 없다).
// 지표면 관측 모드에서는 관측지 기준으로 천구를 돌린다.
// 100광년 안의 별은 NearbyStars가 실제 3D 위치에 그리고, 태양에서 수천 광년 넘게 멀어지면
// 천구(은하수 띠·별)는 사라지고 3D 은하 모형(Galaxy)이 보인다.
const CONSTELLATION_LIMIT_AU = 10 * LIGHT_YEAR_AU
const scratch = {}
// StarField·MilkyWay가 프레임마다 읽어 가는 값: 별과 은하수의 밝기(1 = 그대로, 0 = 사라짐),
// 지표면 관측인지(1/0), 그때 천구 좌표로 본 천정 방향
const fade = { value: 1, milkyWay: 1, ground: 0, up: new Vector3(0, 1, 0) }
const inverse = new Quaternion()
// 지표면 관측에서는 선과 이름이 별빛을 가리지 않게 옅게 그린다
const GROUND_LINE_STRENGTH = 0.5

export default function SkyDome() {
  const group = useRef(null)
  const showConstellations = useSimStore((state) => state.showConstellations)
  const showCelestialLines = useSimStore((state) => state.showCelestialLines)
  const showGalacticGrid = useSimStore((state) => state.showGalacticGrid)
  const lineStrength = useSimStore((state) => (state.cameraMode === 'ground' ? GROUND_LINE_STRENGTH : 1))
  const constellationGroup = useRef(null)
  const referenceLines = useRef(null)
  // 근처 항성을 3D로 그리고 있으면 그 별들은 천구에서 뺀다 (지표면 관측에서는 천구에 모두 그린다)
  const showNearbyStars = useSimStore((state) => state.showNearbyStars && state.cameraMode !== 'ground')
  const { hips } = useNearbyStars()
  const excludeHips = showNearbyStars && hips.size > 0 ? hips : null

  useFrame(({ camera }) => {
    if (!group.current) return
    group.current.position.copy(camera.position)
    // 지표면 관측 중에는 천구를 관측지의 지평 좌표로 돌린다 (지구 자전에 따라 하늘이 돈다)
    fade.ground = useSimStore.getState().cameraMode === 'ground' ? 1 : 0
    if (fade.ground) {
      group.current.quaternion.copy(groundState.skyQuaternion)
      fade.up.set(0, 1, 0).applyQuaternion(inverse.copy(groundState.skyQuaternion).invert())
    } else {
      group.current.quaternion.identity()
    }
    // 별자리 모양은 태양에서 본 모습이다. 태양에서 멀리 벗어나면 가까운 별이 옮겨 가 맞지 않으므로 감춘다
    const { scaleMode, cameraMode, showGalaxy } = useSimStore.getState()
    const real = sceneToRealAU(camera.position, scaleMode, scratch)
    const distance = cameraMode === 'ground' ? 0 : Math.hypot(real.x, real.y, real.z)
    if (constellationGroup.current) constellationGroup.current.visible = distance < CONSTELLATION_LIMIT_AU
    // 은하 모형이 없는 교육용 스케일에서는 천구를 그대로 둔다
    fade.value = showGalaxy && scaleMode === 'real' ? 1 - galaxyVisibility(distance) : 1
    fade.milkyWay = fade.value
    // 대기를 켠 지표면에서는 박명과 달빛이 별빛을 누른다
    if (fade.ground && useSimStore.getState().showAtmosphere) {
      const visible = starVisibility(groundState.sunAltitude, groundState.moonLight)
      fade.value = visible.stars
      fade.milkyWay = visible.milkyWay
    }
    // 황도·천구 적도·은하 적도는 태양계에서 본 하늘의 기준선이라, 은하 모형이 보일 만큼 멀어지면 감춘다
    if (referenceLines.current) referenceLines.current.visible = fade.ground === 1 || fade.value > 0.5
  })

  return (
    <group ref={group}>
      <MilkyWay fade={fade} />
      <StarField excludeHips={excludeHips} fade={fade} />
      <group ref={constellationGroup}>{showConstellations && <ConstellationLines strength={lineStrength} />}</group>
      <group ref={referenceLines}>
        {showCelestialLines && <CelestialLines strength={lineStrength} />}
        {showGalacticGrid && <GalacticLines />}
      </group>
    </group>
  )
}
