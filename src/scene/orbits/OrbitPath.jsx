import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Color } from 'three'
import { orbitalPeriodDays } from '../../astro/derived.js'
import { osculatingElements } from '../../astro/ephemeris.js'
import { positionFromElements } from '../../astro/kepler.js'
import { BODIES } from '../../data/bodies.js'
import { toScene } from '../../sim/scale.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'

const SEGMENTS = 512
// 궤도 요소는 천천히 변하므로 이만큼 시간이 흐른 뒤에만 다시 계산한다
const REBUILD_AFTER_DAYS = 365
// 천체가 이만큼(도) 움직였을 때만 꼬리 색을 다시 칠한다
const RECOLOR_STEP_DEG = 1
const WHITE = new Color('#ffffff')

// 그 순간의 접촉 궤도 요소로 그리므로 천체가 궤도선 위에 놓인다.
// 천체가 방금 지나온 쪽은 밝고, 앞쪽으로 갈수록 옅어지는 꼬리로 칠한다.
// 선택하거나 마우스를 올린 천체의 궤도는 밝고 굵게 강조한다.
export default function OrbitPath({ id }) {
  const scaleMode = useSimStore((state) => state.scaleMode)
  const selected = useSimStore((state) => state.selectedId === id)
  const hovered = useSimStore((state) => state.hoveredId === id)
  const [jdTT, setJdTT] = useState(() => simClock.jdTT)
  const line = useRef(null)
  const lastAnomaly = useRef(null)

  const orbit = useMemo(() => {
    const elements = osculatingElements(id, jdTT)
    const points = []
    for (let i = 0; i <= SEGMENTS; i++) {
      const p = toScene(positionFromElements({ ...elements, M: (i * 360) / SEGMENTS }), scaleMode)
      points.push([p.x, p.y, p.z])
    }
    return {
      points,
      M0: elements.M,
      n: elements.n ?? 360 / orbitalPeriodDays(elements.a), // 평균 운동(도/일)
      jd0: jdTT,
    }
  }, [id, jdTT, scaleMode])

  const baseColor = useMemo(() => {
    const color = new Color(BODIES[id].orbitColor)
    return selected || hovered ? color.lerp(WHITE, 0.45) : color
  }, [id, selected, hovered])

  const colors = useRef(new Float32Array((SEGMENTS + 1) * 3))
  const initialColors = useMemo(() => orbit.points.map(() => [baseColor.r, baseColor.g, baseColor.b]), [orbit, baseColor])

  // 궤도나 색이 바뀌면 다음 프레임에 꼬리를 다시 칠한다
  useEffect(() => {
    lastAnomaly.current = null
  }, [orbit, baseColor])

  useFrame(() => {
    if (Math.abs(simClock.jdTT - jdTT) > REBUILD_AFTER_DAYS) setJdTT(simClock.jdTT)

    const anomaly = orbit.M0 + orbit.n * (simClock.jdTT - orbit.jd0)
    if (lastAnomaly.current !== null && Math.abs(anomaly - lastAnomaly.current) < RECOLOR_STEP_DEG) return
    if (!line.current) return
    lastAnomaly.current = anomaly

    for (let i = 0; i <= SEGMENTS; i++) {
      const behind = ((((anomaly - (i * 360) / SEGMENTS) % 360) + 360) % 360) / 360 // 0: 천체 위치, 1: 한 바퀴 뒤
      const k = 0.2 + 0.8 * (1 - behind) ** 2
      colors.current[i * 3] = baseColor.r * k
      colors.current[i * 3 + 1] = baseColor.g * k
      colors.current[i * 3 + 2] = baseColor.b * k
    }
    line.current.geometry.setColors(colors.current)
  })

  const emphasized = selected || hovered
  return (
    <Line
      ref={line}
      points={orbit.points}
      vertexColors={initialColors}
      color="#ffffff"
      lineWidth={emphasized ? 2 : 1}
      transparent
      opacity={emphasized ? 0.95 : 0.6}
      depthWrite={false}
    />
  )
}
