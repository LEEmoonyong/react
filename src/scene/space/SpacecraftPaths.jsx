import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color } from 'three'
import { heliocentricPosition } from '../../astro/ephemeris.js'
import { spacecraftPosition, spacecraftSampleTimes, spacecraftSpan } from '../../astro/spacecraft.js'
import { BODIES, SPACECRAFT_BODY_IDS } from '../../data/bodies.js'
import { spacecraftScenePosition } from '../../sim/spacecraftScene.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'

// 탐사선 궤적선. 지나온 길은 밝게, 앞으로 갈 길(예측)은 흐리게 칠한다.
// 교육용 스케일의 행성 근처 보정(spacecraftScene.js)을 점마다 똑같이 적용해 모형이 선 위에 놓이게 한다.

const STEP_DAYS = 15
const PAST = 0.95
const FUTURE = 0.22

/** 궤적 원본 점 + 일정 간격 점의 시각 */
function pathTimes(id) {
  const { start, end } = spacecraftSpan(id)
  const times = new Set(spacecraftSampleTimes(id))
  for (let t = start; t < end; t += STEP_DAYS) times.add(t)
  return Float64Array.from([...times].sort((a, b) => a - b))
}

function Path({ id }) {
  const scaleMode = useSimStore((state) => state.scaleMode)
  const line = useRef(null)
  const lastIndex = useRef(-1)
  const colors = useRef(null)

  const path = useMemo(() => {
    const times = pathTimes(id)
    const points = []
    const helio = {}
    const scene = {}
    for (const t of times) {
      spacecraftPosition(id, t, helio)
      spacecraftScenePosition(helio, (planet) => heliocentricPosition(planet, t), scaleMode, scene)
      points.push([scene.x, scene.y, scene.z])
    }
    return { times, points }
  }, [id, scaleMode])

  const base = useMemo(() => new Color(BODIES[id].pathColor), [id])
  const initialColors = useMemo(() => path.points.map(() => [base.r * FUTURE, base.g * FUTURE, base.b * FUTURE]), [path, base])

  useEffect(() => {
    colors.current = new Float32Array(path.points.length * 3)
    lastIndex.current = -1
  }, [path])

  useFrame(() => {
    if (!line.current || !colors.current) return
    // 지금 시각까지 지나온 점 개수
    const { times } = path
    let lo = 0
    let hi = times.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (times[mid] <= simClock.jdTT) lo = mid + 1
      else hi = mid
    }
    if (lo === lastIndex.current) return
    lastIndex.current = lo
    const c = colors.current
    for (let i = 0; i < times.length; i++) {
      const k = i < lo ? PAST : FUTURE
      c[i * 3] = base.r * k
      c[i * 3 + 1] = base.g * k
      c[i * 3 + 2] = base.b * k
    }
    line.current.geometry.setColors(c)
  })

  return <Line ref={line} points={path.points} vertexColors={initialColors} lineWidth={1.5} transparent depthWrite={false} />
}

export default function SpacecraftPaths() {
  return SPACECRAFT_BODY_IDS.map((id) => <Path key={id} id={id} />)
}
