import { useColorTexture } from './textures.js'

// 텍스처는 경도 0도가 로컬 +X에 오도록 SphereGeometry 기본 배치를 그대로 쓴다 (bodyOrientations.js 참고).

/** 텍스처가 없거나 불러오는 중일 때 쓰는 단색 구 (태양빛을 받는다) */
export function PlainSphere({ radius, color }) {
  return (
    <mesh>
      <sphereGeometry args={[radius, 32, 16]} />
      <meshStandardMaterial color={color} roughness={1} metalness={0} />
    </mesh>
  )
}

export function TexturedSphere({ radius, file }) {
  const map = useColorTexture(file)
  return (
    <mesh>
      <sphereGeometry args={[radius, 64, 32]} />
      <meshStandardMaterial map={map} roughness={1} metalness={0} />
    </mesh>
  )
}
