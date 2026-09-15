import { Line } from '@react-three/drei'
import { useMemo } from 'react'

const SEGMENTS = 64

// 자전축(북극 쪽은 밝게), 적도, 본초자오선 표시. 천체와 함께 기울고 돈다.
export default function BodyAxes({ radius }) {
  const equator = useMemo(() => {
    const r = radius * 1.25
    const points = []
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = (i / SEGMENTS) * 2 * Math.PI
      points.push([Math.cos(t) * r, 0, Math.sin(t) * r])
    }
    return points
  }, [radius])

  return (
    <>
      <Line points={[[0, 0, 0], [0, radius * 1.9, 0]]} color="#ff8a5c" lineWidth={1.5} />
      <Line points={[[0, 0, 0], [0, -radius * 1.9, 0]]} color="#7a4636" lineWidth={1.5} />
      <Line points={equator} color="#7fd0ff" lineWidth={1} transparent opacity={0.7} />
      <Line points={[[radius * 1.0, 0, 0], [radius * 1.6, 0, 0]]} color="#ffe066" lineWidth={2} />
    </>
  )
}
