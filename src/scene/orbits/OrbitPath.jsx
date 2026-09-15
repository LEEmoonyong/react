import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import { osculatingElements } from '../../astro/ephemeris.js'
import { positionFromElements } from '../../astro/kepler.js'
import { BODIES } from '../../data/bodies.js'
import { toScene } from '../../sim/scale.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'

const SEGMENTS = 512
// 궤도 요소는 천천히 변하므로 이만큼 시간이 흐른 뒤에만 다시 계산한다
const REBUILD_AFTER_DAYS = 365

// 그 순간의 접촉 궤도 요소로 그리므로 천체가 궤도선 위에 놓인다.
export default function OrbitPath({ id }) {
  const scaleMode = useSimStore((state) => state.scaleMode)
  const [jdTT, setJdTT] = useState(() => simClock.jdTT)

  useFrame(() => {
    if (Math.abs(simClock.jdTT - jdTT) > REBUILD_AFTER_DAYS) setJdTT(simClock.jdTT)
  }, -1)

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
