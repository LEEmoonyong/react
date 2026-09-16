import { CameraControls } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { BODIES } from '../data/bodies.js'
import { bodyPositions } from '../sim/bodyPositions.js'
import { DEFAULT_VIEW, sceneRadius } from '../sim/scale.js'
import { useSimStore } from '../store/useSimStore.js'
import PostEffects from './PostEffects.jsx'
import SolarLight from './SolarLight.jsx'
import SolarSystem from './SolarSystem.jsx'
import SkyDome from './sky/SkyDome.jsx'
import DistanceRings from './space/DistanceRings.jsx'
import EclipticGrid from './space/EclipticGrid.jsx'

const ORIGIN = { x: 0, y: 0, z: 0 }

// 스케일 모드를 바꾸면 그 모드에 맞는 거리로 카메라를 옮긴다.
// focusBodyId는 확인용 임시 기능으로, 7단계에서 선택·자동 비행·기준 좌표계 잠금으로 바뀐다.
function CameraRig() {
  const controls = useRef(null)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const focusBodyId = useSimStore((state) => state.focusBodyId)

  useEffect(() => {
    const c = controls.current
    if (!c) return
    if (!focusBodyId) {
      const [x, y, z] = DEFAULT_VIEW[scaleMode]
      c.setLookAt(x, y, z, 0, 0, 0, true)
      return
    }
    const p = bodyPositions.get(focusBodyId) ?? ORIGIN
    const d = sceneRadius(BODIES[focusBodyId].radiusKm, scaleMode) * 7
    c.setLookAt(p.x + d, p.y + d * 0.5, p.z + d, p.x, p.y, p.z, false)
  }, [scaleMode, focusBodyId])

  // 대상이 공전해도 화면 중앙에 두도록 목표점을 매 프레임 옮긴다
  useFrame(() => {
    if (!focusBodyId || !controls.current) return
    const p = bodyPositions.get(focusBodyId) ?? ORIGIN
    controls.current.moveTo(p.x, p.y, p.z, false)
  }, -1)

  return <CameraControls ref={controls} makeDefault />
}

export default function SolarSystemCanvas() {
  const showGrid = useSimStore((state) => state.showGrid)

  return (
    <Canvas
      flat
      camera={{ position: DEFAULT_VIEW.educational, fov: 50, near: 0.001, far: 1e7 }}
      gl={{ antialias: true, logarithmicDepthBuffer: true }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#000000']} />
      <CameraRig />
      <SolarLight />
      <SkyDome />
      {showGrid && (
        <>
          <EclipticGrid />
          <DistanceRings />
        </>
      )}
      <SolarSystem />
      <PostEffects />
    </Canvas>
  )
}
