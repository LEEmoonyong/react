import { Line } from '@react-three/drei'
import { useMemo } from 'react'
import { sceneDistance } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'
import TextSprite from '../labels/TextSprite.jsx'

const RINGS_AU = [1, 2, 5, 10, 20, 50]
const SEGMENTS = 256
const LABEL_ANGLE = -Math.PI / 5

// 태양 중심 거리 링. 교육용 스케일에서는 압축된 반지름으로 그려 스케일 차이를 드러낸다.
export default function DistanceRings() {
  const scaleMode = useSimStore((state) => state.scaleMode)

  const rings = useMemo(
    () =>
      RINGS_AU.map((au) => {
        const r = sceneDistance(au, scaleMode)
        const points = []
        for (let i = 0; i <= SEGMENTS; i++) {
          const t = (i / SEGMENTS) * 2 * Math.PI
          points.push([Math.cos(t) * r, 0, Math.sin(t) * r])
        }
        return { au, points, label: [Math.cos(LABEL_ANGLE) * r, 0, Math.sin(LABEL_ANGLE) * r] }
      }),
    [scaleMode],
  )

  return (
    <>
      {rings.map(({ au, points, label }) => (
        <group key={au}>
          <Line points={points} color="#2f5c88" lineWidth={1} transparent opacity={0.4} depthWrite={false} />
          <TextSprite text={au + ' AU'} position={label} height={0.016} color="#4f7fae" opacity={0.8} />
        </group>
      ))}
    </>
  )
}
