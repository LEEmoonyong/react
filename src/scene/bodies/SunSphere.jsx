import { BODIES } from '../../data/bodies.js'
import { sceneRadius } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'

// 태양은 늘 원점에 있다. 빛 번짐과 조명은 6단계에서 붙인다.
export default function SunSphere() {
  const scaleMode = useSimStore((state) => state.scaleMode)
  const radius = sceneRadius(BODIES.sun.radiusKm, scaleMode)

  return (
    <mesh>
      <sphereGeometry args={[radius, 48, 24]} />
      <meshBasicMaterial color={BODIES.sun.color} />
    </mesh>
  )
}
