import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Color } from 'three'
import { orbitalPeriodDays } from '../../astro/derived.js'
import { osculatingElements } from '../../astro/ephemeris.js'
import { orbitSamples } from '../../astro/orbitSamples.js'
import { BODIES } from '../../data/bodies.js'
import { bodyPositions } from '../../sim/bodyPositions.js'
import { sceneMoonOffset, toScene } from '../../sim/scale.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'

const SEGMENTS = 512
// 궤도 요소는 천천히 변하므로 이만큼 시간이 흐른 뒤에만 다시 계산한다.
// 달의 궤도는 태양의 인력으로 한 달 사이에도 모양이 바뀌므로 자주 다시 그린다.
const REBUILD_AFTER_DAYS = 365
const MOON_REBUILD_AFTER_DAYS = 1
// 시간을 아주 빠르게 돌릴 때 위성 궤도를 매 프레임 다시 만들지 않도록 최소 간격을 둔다
const MOON_REBUILD_MIN_MS = 250
// 화면에서 궤도 반지름이 이보다 작으면 위성 궤도선을 감춘다 (멀리서 모행성 위에 뭉쳐 보이지 않게)
const MOON_ORBIT_MIN_PX = 12
// 천체가 이만큼(도) 움직였을 때만 꼬리 색을 다시 칠한다
const RECOLOR_STEP_DEG = 1
const WHITE = new Color('#ffffff')

// 그 순간의 접촉 궤도 요소로 그리므로 천체가 궤도선 위에 놓인다.
// 천체가 방금 지나온 쪽은 밝고, 앞쪽으로 갈수록 옅어지는 꼬리로 칠한다.
// 선택하거나 마우스를 올린 천체의 궤도는 밝고 굵게 강조한다.
// 위성의 궤도는 모행성 중심 궤도 요소로 그리고, 모행성을 따라 움직인다.
export default function OrbitPath({ id }) {
  const { parent } = BODIES[id]
  const scaleMode = useSimStore((state) => state.scaleMode)
  const selected = useSimStore((state) => state.selectedId === id)
  const hovered = useSimStore((state) => state.hoveredId === id)
  const [jdTT, setJdTT] = useState(() => simClock.jdTT)
  const line = useRef(null)
  const group = useRef(null)
  const lastAnomaly = useRef(null)
  const lastRebuildMs = useRef(0)

  const orbit = useMemo(() => {
    const elements = osculatingElements(id, jdTT)
    const samples = orbitSamples(elements, SEGMENTS)
    const points = []
    let radius = 0
    for (const p of samples.points) {
      const q = parent ? sceneMoonOffset(p, BODIES[parent].radiusKm, scaleMode) : toScene(p, scaleMode)
      points.push([q.x, q.y, q.z])
      radius = Math.max(radius, Math.hypot(q.x, q.y, q.z))
    }
    return {
      points,
      radius,
      anomalies: samples.anomalies,
      closed: samples.closed,
      M0: elements.M,
      n: elements.n ?? 360 / orbitalPeriodDays(elements.a), // 평균 운동(도/일)
      jd0: jdTT,
    }
  }, [id, parent, jdTT, scaleMode])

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

  useFrame(({ camera, size }) => {
    if (parent) {
      const now = performance.now()
      if (Math.abs(simClock.jdTT - jdTT) > MOON_REBUILD_AFTER_DAYS && now - lastRebuildMs.current > MOON_REBUILD_MIN_MS) {
        lastRebuildMs.current = now
        setJdTT(simClock.jdTT)
      }
      if (group.current) {
        const p = bodyPositions.get(parent)
        group.current.position.set(p.x, p.y, p.z)
        const distance = camera.position.distanceTo(group.current.position)
        const radiusPx = (orbit.radius / (distance * Math.tan((camera.fov * Math.PI) / 360))) * (size.height / 2)
        group.current.visible = radiusPx >= MOON_ORBIT_MIN_PX
      }
    } else if (Math.abs(simClock.jdTT - jdTT) > REBUILD_AFTER_DAYS) {
      setJdTT(simClock.jdTT)
    }

    const anomaly = orbit.M0 + orbit.n * (simClock.jdTT - orbit.jd0)
    if (lastAnomaly.current !== null && Math.abs(anomaly - lastAnomaly.current) < RECOLOR_STEP_DEG) return
    if (!line.current) return
    lastAnomaly.current = anomaly

    for (let i = 0; i <= SEGMENTS; i++) {
      let k
      if (orbit.closed) {
        const behind = ((((anomaly - orbit.anomalies[i]) % 360) + 360) % 360) / 360 // 0: 천체 위치, 1: 한 바퀴 뒤
        k = 0.2 + 0.8 * (1 - behind) ** 2
      } else {
        // 쌍곡선: 지나온 길은 밝게, 앞으로 갈 길은 흐리게
        k = orbit.anomalies[i] <= anomaly ? 0.9 : 0.3
      }
      colors.current[i * 3] = baseColor.r * k
      colors.current[i * 3 + 1] = baseColor.g * k
      colors.current[i * 3 + 2] = baseColor.b * k
    }
    line.current.geometry.setColors(colors.current)
  })

  const emphasized = selected || hovered
  return (
    <group ref={group}>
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
    </group>
  )
}
