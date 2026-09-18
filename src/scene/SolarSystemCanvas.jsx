import { PerformanceMonitor } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import FlightTarget from '../camera/FlightTarget.jsx'
import FreeFlyControls from '../camera/FreeFlyControls.jsx'
import GroundViewControls from '../camera/GroundViewControls.jsx'
import OrbitCameraRig from '../camera/OrbitCameraRig.jsx'
import { attachKeyboard } from '../input/keyboard.js'
import { DEFAULT_VIEW } from '../sim/scale.js'
import { useSimStore } from '../store/useSimStore.js'
import PostEffects from './PostEffects.jsx'
import SimulationDriver from './SimulationDriver.jsx'
import SolarLight from './SolarLight.jsx'
import SolarSystem from './SolarSystem.jsx'
import GroundDriver from './ground/GroundDriver.jsx'
import GroundSky from './ground/GroundSky.jsx'
import LabelProjector from './labels/LabelProjector.jsx'
import SkyDome from './sky/SkyDome.jsx'
import DistanceRings from './space/DistanceRings.jsx'
import EclipticGrid from './space/EclipticGrid.jsx'
import ExoplanetSystems from './space/ExoplanetSystems.jsx'
import Galaxy from './space/Galaxy.jsx'
import NearbyStars from './space/NearbyStars.jsx'
import SmallBodyField from './space/SmallBodyField.jsx'

export default function SolarSystemCanvas() {
  const showGrid = useSimStore((state) => state.showGrid)
  // 지표면 관측 중에는 태양계 3D 장면 대신 관측지에서 본 하늘을 그린다
  const ground = useSimStore((state) => state.cameraMode === 'ground')
  const showNearbyStars = useSimStore((state) => state.showNearbyStars)
  const showExoplanets = useSimStore((state) => state.showExoplanets)
  const showGalaxy = useSimStore((state) => state.showGalaxy && state.scaleMode === 'real')
  // 고해상도 화면에서 프레임이 떨어지면 픽셀 비율을 1로 낮추고, 여유가 생기면 되돌린다
  const maxDpr = typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  const [dpr, setDpr] = useState(maxDpr)

  // 비행·카메라 키 상태 (event.code 기준, 창 포커스를 잃으면 모두 뗌)
  useEffect(() => attachKeyboard(), [])

  return (
    <Canvas
      flat
      // 실제 스케일에서 지구 반지름은 0.00004 AU라 가까이 다가가려면 near가 아주 작아야 한다.
      // 로그 깊이 버퍼라 near·far 비율이 커도 깊이 정밀도가 유지된다. far는 은하 전체(수십억 AU)를 담는다.
      camera={{ position: DEFAULT_VIEW.educational, fov: 50, near: 1e-6, far: 1e11 }}
      gl={{ antialias: true, logarithmicDepthBuffer: true }}
      dpr={dpr}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(maxDpr)} onFallback={() => setDpr(1)} flipflops={3} />
      <color attach="background" args={['#000000']} />
      <GroundViewControls />
      <OrbitCameraRig />
      <FreeFlyControls />
      <SimulationDriver />
      <SolarLight />
      <SkyDome />
      {ground ? (
        <>
          <GroundDriver />
          <GroundSky />
        </>
      ) : (
        <>
          {showGrid && (
            <>
              <EclipticGrid />
              <DistanceRings />
            </>
          )}
          <SmallBodyField />
          {showGalaxy && <Galaxy />}
          {showNearbyStars && <NearbyStars />}
          {showNearbyStars && showExoplanets && <ExoplanetSystems />}
          <SolarSystem />
          <LabelProjector />
          <FlightTarget />
        </>
      )}
      <PostEffects />
    </Canvas>
  )
}
