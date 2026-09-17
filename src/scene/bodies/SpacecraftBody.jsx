import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { spacecraftActive } from '../../astro/spacecraft.js'
import { BODIES } from '../../data/bodies.js'
import { bodyPositions } from '../../sim/bodyPositions.js'
import { sceneRadius } from '../../sim/scale.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { bodyPointerHandlers } from './bodyPointer.js'

// 탐사선 모형: 접시 안테나, 본체, 긴 붐. 실제 크기로는 보이지 않으므로 viewRadiusKm 크기로 그린다.
// 보이저·뉴호라이즌스·파이어니어는 모두 고이득 안테나를 지구 쪽으로 향한 채 날아가므로 접시가 지구를 바라보게 한다.
// 발사 전과 궤적 자료가 끝난 뒤에는 감춘다.

const DISH_COLOR = '#e8e4da'
const BUS_COLOR = '#8a7a58'

export default function SpacecraftBody({ id }) {
  const body = BODIES[id]
  const group = useRef(null)
  const model = useRef(null)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const size = sceneRadius(body.viewRadiusKm, scaleMode)

  useFrame(() => {
    if (!group.current || !model.current) return
    const active = spacecraftActive(id, simClock.jdTT)
    group.current.visible = active
    if (!active) return
    const p = bodyPositions.get(id)
    group.current.position.set(p.x, p.y, p.z)
    const earth = bodyPositions.get('earth')
    model.current.lookAt(earth.x, earth.y, earth.z) // 모형의 +Z(접시 방향)가 지구를 향한다
  }, -1)

  return (
    <group ref={group} {...bodyPointerHandlers(id)}>
      <group ref={model}>
        {/* 접시 안테나: 원기둥 축(+Y)을 +Z로 눕힌다 */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, size * 0.25]}>
          <cylinderGeometry args={[size, size * 0.35, size * 0.18, 32]} />
          <meshStandardMaterial color={DISH_COLOR} roughness={0.6} metalness={0.2} />
        </mesh>
        <mesh>
          <boxGeometry args={[size * 0.7, size * 0.7, size * 0.45]} />
          <meshStandardMaterial color={BUS_COLOR} roughness={0.7} metalness={0.3} />
        </mesh>
        {/* 과학 장비 붐과 원자력 전지 붐 */}
        <mesh rotation={[0, 0, Math.PI / 2]} position={[size * 1.3, 0, 0]}>
          <cylinderGeometry args={[size * 0.04, size * 0.04, size * 2, 8]} />
          <meshStandardMaterial color={DISH_COLOR} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[-size * 1.1, 0, 0]}>
          <cylinderGeometry args={[size * 0.08, size * 0.08, size * 1.6, 8]} />
          <meshStandardMaterial color={BUS_COLOR} />
        </mesh>
      </group>
    </group>
  )
}
