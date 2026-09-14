import { BODIES } from '../../data/bodies.js'
import { sceneRadius } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'

// 텍스처와 조명은 6단계, 클릭·라벨은 7단계에서 붙인다.
export default function BodySphere({ id, position }) {
  const body = BODIES[id]
  const scaleMode = useSimStore((state) => state.scaleMode)
  const radius = sceneRadius(body.radiusKm, scaleMode)

  return (
    <mesh position={position}>
      <sphereGeometry args={[radius, 32, 16]} />
      <meshBasicMaterial color={body.color} />
    </mesh>
  )
}
