import { useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import { Color } from 'three'
import { BODIES } from '../../data/bodies.js'
import { bodyOrientations } from '../../sim/bodyOrientations.js'
import { sceneRadius } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'
import BodyAxes from './BodyAxes.jsx'
import { bodyPointerHandlers } from './bodyPointer.js'
import { useColorTexture } from './textures.js'

// 1보다 밝은 색을 써서 Bloom 효과의 기준 밝기를 넘기게 한다 (빛 번짐)
const GLOW = new Color(2.6, 2.1, 1.5)

function SunSurface({ radius }) {
  const map = useColorTexture(BODIES.sun.texture)
  return (
    <mesh>
      <sphereGeometry args={[radius, 64, 32]} />
      <meshBasicMaterial map={map} color={GLOW} toneMapped={false} />
    </mesh>
  )
}

// 태양은 늘 원점에 있다. 스스로 빛나므로 조명을 받지 않는 재질을 쓴다.
export default function SunSphere() {
  const group = useRef(null)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const showAxes = useSimStore((state) => state.showAxes)
  const radius = sceneRadius(BODIES.sun.radiusKm, scaleMode)

  useFrame(() => {
    group.current?.quaternion.copy(bodyOrientations.get('sun'))
  }, -1)

  return (
    <group ref={group} {...bodyPointerHandlers('sun')}>
      <Suspense
        fallback={
          <mesh>
            <sphereGeometry args={[radius, 48, 24]} />
            <meshBasicMaterial color={GLOW} toneMapped={false} />
          </mesh>
        }
      >
        <SunSurface radius={radius} />
      </Suspense>
      {showAxes && <BodyAxes radius={radius} />}
    </group>
  )
}
