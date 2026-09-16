import { useMemo } from 'react'
import { DoubleSide, RingGeometry, Vector3 } from 'three'
import { useColorTexture } from './textures.js'

// 행성 고리. RingGeometry의 기본 UV는 평면 투영이라, u = 정규화한 반지름으로 다시 써서
// 가로로 긴 고리 텍스처가 안쪽에서 바깥쪽으로 방사형으로 입혀지게 한다.
// 행성 그룹의 자식이므로 자전축과 함께 기울어진 적도면에 놓인다.
export default function Rings({ innerRadius, outerRadius, file }) {
  const map = useColorTexture(file)

  const geometry = useMemo(() => {
    const g = new RingGeometry(innerRadius, outerRadius, 180, 1)
    const position = g.attributes.position
    const uv = g.attributes.uv
    const v = new Vector3()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      uv.setXY(i, (v.length() - innerRadius) / (outerRadius - innerRadius), 0.5)
    }
    return g
  }, [innerRadius, outerRadius])

  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]}>
      <meshStandardMaterial
        map={map}
        side={DoubleSide}
        transparent
        alphaTest={0.02}
        depthWrite={false}
        roughness={1}
        metalness={0}
      />
    </mesh>
  )
}
