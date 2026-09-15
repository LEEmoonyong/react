import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { BODIES } from '../../data/bodies.js'
import { bodyOrientations } from '../../sim/bodyOrientations.js'
import { sceneRadius } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'
import BodyAxes from './BodyAxes.jsx'

// 태양은 늘 원점에 있다. 빛 번짐과 조명은 6단계에서 붙인다.
export default function SunSphere() {
  const group = useRef(null)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const showAxes = useSimStore((state) => state.showAxes)
  const radius = sceneRadius(BODIES.sun.radiusKm, scaleMode)

  useFrame(() => {
    group.current?.quaternion.copy(bodyOrientations.get('sun'))
  }, -1)

  return (
    <group ref={group}>
      <mesh>
        <sphereGeometry args={[radius, 48, 24]} />
        <meshBasicMaterial color={BODIES.sun.color} />
      </mesh>
      {showAxes && <BodyAxes radius={radius} />}
    </group>
  )
}
