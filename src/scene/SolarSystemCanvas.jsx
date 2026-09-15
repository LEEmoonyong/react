import { CameraControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { DEFAULT_VIEW } from '../sim/scale.js'
import { useSimStore } from '../store/useSimStore.js'
import SolarSystem from './SolarSystem.jsx'
import SkyDome from './sky/SkyDome.jsx'
import DistanceRings from './space/DistanceRings.jsx'
import EclipticGrid from './space/EclipticGrid.jsx'

// 스케일 모드를 바꾸면 그 모드에 맞는 거리로 카메라를 옮긴다 (8단계에서 카메라 시스템으로 확장).
function CameraRig() {
  const controls = useRef(null)
  const scaleMode = useSimStore((state) => state.scaleMode)

  useEffect(() => {
    const [x, y, z] = DEFAULT_VIEW[scaleMode]
    controls.current?.setLookAt(x, y, z, 0, 0, 0, true)
  }, [scaleMode])

  return <CameraControls ref={controls} makeDefault />
}

export default function SolarSystemCanvas() {
  const showGrid = useSimStore((state) => state.showGrid)

  return (
    <Canvas
      camera={{ position: DEFAULT_VIEW.educational, fov: 50, near: 0.001, far: 1e7 }}
      gl={{ antialias: true, logarithmicDepthBuffer: true }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#000000']} />
      <CameraRig />
      <SkyDome />
      {showGrid && (
        <>
          <EclipticGrid />
          <DistanceRings />
        </>
      )}
      <SolarSystem />
    </Canvas>
  )
}
