import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { BODIES } from '../../data/bodies.js'
import { bodyPositions } from '../../sim/bodyPositions.js'
import { sceneRadius } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'

// 텍스처와 조명은 6단계, 클릭과 라벨은 7단계에서 붙인다.
export default function BodySphere({ id }) {
  const body = BODIES[id]
  const mesh = useRef(null)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const radius = sceneRadius(body.radiusKm, scaleMode)

  // 위치는 SimulationDriver가 계산한 값을 프레임마다 옮겨 쓴다 (리렌더링 없음)
  useFrame(() => {
    const p = bodyPositions.get(id)
    if (p && mesh.current) mesh.current.position.set(p.x, p.y, p.z)
  }, -1)

  return (
    <mesh ref={mesh}>
      <sphereGeometry args={[radius, 32, 16]} />
      <meshBasicMaterial color={body.color} />
    </mesh>
  )
}
