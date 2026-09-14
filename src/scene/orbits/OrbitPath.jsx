import { Line } from '@react-three/drei'
import { useMemo } from 'react'
import { osculatingElements } from '../../astro/ephemeris.js'
import { positionFromElements } from '../../astro/kepler.js'
import { BODIES } from '../../data/bodies.js'
import { toScene } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'

const SEGMENTS = 512

// 그 순간의 접촉 궤도 요소로 그리므로 천체가 궤도선 위에 정확히 놓인다.
export default function OrbitPath({ id, jdTT }) {
  const scaleMode = useSimStore((state) => state.scaleMode)

  const points = useMemo(() => {
    const elements = osculatingElements(id, jdTT)
    const result = []
    for (let i = 0; i <= SEGMENTS; i++) {
      const p = toScene(positionFromElements({ ...elements, M: (i * 360) / SEGMENTS }), scaleMode)
      result.push([p.x, p.y, p.z])
    }
    return result
  }, [id, jdTT, scaleMode])

  return (
    <Line
      points={points}
      color={BODIES[id].orbitColor}
      lineWidth={1}
      transparent
      opacity={0.5}
      depthWrite={false}
    />
  )
}
