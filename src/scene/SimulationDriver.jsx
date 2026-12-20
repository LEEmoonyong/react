import { useFrame } from '@react-three/fiber'
import { Matrix4, Vector3 } from 'three'
import { eclipticToScene } from '../astro/frames.js'
import { bodyOrientation } from '../astro/rotation.js'
import { leaveFinishedShip, paceClock } from '../lab/flight.js'
import { updateShips } from '../lab/shipScene.js'
import { BODY_IDS } from '../data/bodies.js'
import { bodyOrientations } from '../sim/bodyOrientations.js'
import { bodyPositions } from '../sim/bodyPositions.js'
import { updateScenePositions } from '../sim/scenePositions.js'
import { publishThrottled, simClock } from '../sim/simClock.js'
import { useSimStore } from '../store/useSimStore.js'

// 매 프레임 시계를 진행하고 모든 천체의 위치와 방향을 계산한다.
// 우선순위 -2로 천체, 카메라(-1), 렌더 순서를 보장한다.
const xAxis = new Vector3()
const yAxis = new Vector3()
const zAxis = new Vector3()
const basis = new Matrix4()

export default function SimulationDriver() {
  useFrame((_, delta) => {
    paceClock() // 실험실 우주선의 비행 단계에 맞춘 시간 빠르기
    simClock.advance(Math.min(delta, 0.1)) // 탭 전환 뒤 순간이동 방지
    const { scaleMode } = useSimStore.getState()

    updateScenePositions(simClock.jdTT, scaleMode, bodyPositions)
    updateShips(simClock.jdTT, scaleMode, simClock.paused ? 0 : Math.min(delta, 0.1))
    leaveFinishedShip()

    for (const id of BODY_IDS) {
      const { pole, meridian } = bodyOrientation(id, simClock.jdUT)
      eclipticToScene(meridian, xAxis)
      eclipticToScene(pole, yAxis)
      zAxis.crossVectors(xAxis, yAxis)
      bodyOrientations.get(id).setFromRotationMatrix(basis.makeBasis(xAxis, yAxis, zAxis))
    }

    publishThrottled(performance.now()) // UI는 10 Hz로만 갱신
  }, -2)

  return null
}
