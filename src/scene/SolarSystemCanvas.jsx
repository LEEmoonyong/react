import { CameraControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'

// 0단계 임시 씬: 카메라 조작을 확인하기 위한 태양 자리 표시자와 격자.
// 실제 천체는 2단계, 황도면 그리드는 4단계에서 교체한다.
export default function SolarSystemCanvas() {
  return (
    <Canvas
      camera={{ position: [0, 6, 14], fov: 50, near: 0.001, far: 1e7 }}
      gl={{ antialias: true, logarithmicDepthBuffer: true }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#000000']} />
      <CameraControls makeDefault />
      <mesh>
        <sphereGeometry args={[1, 48, 24]} />
        <meshBasicMaterial color="#ffcc66" />
      </mesh>
      <gridHelper args={[40, 40, '#1e3a5f', '#0f1d2e']} />
    </Canvas>
  )
}
