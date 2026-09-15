import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { BODIES } from '../../data/bodies.js'
import { bodyOrientations } from '../../sim/bodyOrientations.js'
import { bodyPositions } from '../../sim/bodyPositions.js'
import { sceneRadius } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'
import BodyAxes from './BodyAxes.jsx'

// 텍스처와 조명은 6단계, 클릭과 라벨은 7단계에서 붙인다.
export default function BodySphere({ id }) {
  const body = BODIES[id]
  const group = useRef(null)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const showAxes = useSimStore((state) => state.showAxes)
  const radius = sceneRadius(body.radiusKm, scaleMode)

  // 위치와 방향은 SimulationDriver가 계산한 값을 프레임마다 옮겨 쓴다 (리렌더링 없음)
  useFrame(() => {
    const p = bodyPositions.get(id)
    if (!group.current) return
    if (p) group.current.position.set(p.x, p.y, p.z)
    group.current.quaternion.copy(bodyOrientations.get(id))
  }, -1)

  return (
    <group ref={group}>
      <mesh>
        <sphereGeometry args={[radius, 32, 16]} />
        <meshBasicMaterial color={body.color} />
      </mesh>
      {showAxes && <BodyAxes radius={radius} />}
    </group>
  )
}
