import { useFrame } from '@react-three/fiber'
import { heliocentricPosition } from '../astro/ephemeris.js'
import { ORBITING_IDS } from '../data/bodies.js'
import { bodyPositions } from '../sim/bodyPositions.js'
import { toScene } from '../sim/scale.js'
import { publishThrottled, simClock } from '../sim/simClock.js'
import { useSimStore } from '../store/useSimStore.js'

// 매 프레임 시계를 진행하고 모든 천체 위치를 계산한다.
// 우선순위 -2로 천체 → 카메라(-1) → 렌더 순서를 보장한다.
const scratch = { x: 0, y: 0, z: 0 }

export default function SimulationDriver() {
  useFrame((_, delta) => {
    simClock.advance(Math.min(delta, 0.1)) // 탭 전환 뒤 순간이동 방지
    const { scaleMode } = useSimStore.getState()
    for (const id of ORBITING_IDS) {
      heliocentricPosition(id, simClock.jdTT, scratch)
      toScene(scratch, scaleMode, bodyPositions.get(id))
    }
    publishThrottled(performance.now()) // UI는 10 Hz로만 갱신
  }, -2)

  return null
}
