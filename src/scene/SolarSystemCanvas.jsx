import { Canvas } from '@react-three/fiber'
import { useEffect } from 'react'
import FreeFlyControls from '../camera/FreeFlyControls.jsx'
import OrbitCameraRig from '../camera/OrbitCameraRig.jsx'
import { attachKeyboard } from '../input/keyboard.js'
import { DEFAULT_VIEW } from '../sim/scale.js'
import { useSimStore } from '../store/useSimStore.js'
import PostEffects from './PostEffects.jsx'
import SolarLight from './SolarLight.jsx'
import SolarSystem from './SolarSystem.jsx'
import LabelProjector from './labels/LabelProjector.jsx'
import SkyDome from './sky/SkyDome.jsx'
import DistanceRings from './space/DistanceRings.jsx'
import EclipticGrid from './space/EclipticGrid.jsx'

export default function SolarSystemCanvas() {
  const showGrid = useSimStore((state) => state.showGrid)

  // 비행·카메라 키 상태 (event.code 기준, 창 포커스를 잃으면 모두 뗌)
  useEffect(() => attachKeyboard(), [])

  return (
    <Canvas
      flat
      // 실제 스케일에서 지구 반지름은 0.00004 AU라 가까이 다가가려면 near가 아주 작아야 한다.
      // 로그 깊이 버퍼라 near·far 비율이 커도 깊이 정밀도가 유지된다.
      camera={{ position: DEFAULT_VIEW.educational, fov: 50, near: 1e-6, far: 1e7 }}
      gl={{ antialias: true, logarithmicDepthBuffer: true }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#000000']} />
      <OrbitCameraRig />
      <FreeFlyControls />
      <SolarLight />
      <SkyDome />
      {showGrid && (
        <>
          <EclipticGrid />
          <DistanceRings />
        </>
      )}
      <SolarSystem />
      <LabelProjector />
      <PostEffects />
    </Canvas>
  )
}
