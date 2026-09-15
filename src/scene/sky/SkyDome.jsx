import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { useSimStore } from '../../store/useSimStore.js'
import CelestialLines from './CelestialLines.jsx'
import ConstellationLines from './ConstellationLines.jsx'
import MilkyWay from './MilkyWay.jsx'
import StarField from './StarField.jsx'

// 별은 무한히 멀리 있으므로 천구 전체를 카메라 위치에 붙여 둔다 (비행해도 시차가 없다).
// 항성 확장 단계에서 실제 3D 위치로 바뀐다.
export default function SkyDome() {
  const group = useRef(null)
  const showConstellations = useSimStore((state) => state.showConstellations)
  const showCelestialLines = useSimStore((state) => state.showCelestialLines)

  useFrame(({ camera }) => {
    group.current?.position.copy(camera.position)
  })

  return (
    <group ref={group}>
      <MilkyWay />
      <StarField />
      {showConstellations && <ConstellationLines />}
      {showCelestialLines && <CelestialLines />}
    </group>
  )
}
