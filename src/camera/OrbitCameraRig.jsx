import { CameraControls, CameraControlsImpl } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import { BODIES } from '../data/bodies.js'
import { isPressed } from '../input/keyboard.js'
import { bodyPositions } from '../sim/bodyPositions.js'
import { DEFAULT_VIEW, sceneRadius } from '../sim/scale.js'
import { useSimStore } from '../store/useSimStore.js'
import { axisValue } from './math/flightMath.js'
import { arrivalDistance, easeInOutCubic, gotoDuration, logLerp } from './math/gotoPath.js'

// 궤도 모드 카메라: 대상 주위 회전·확대, 천체 추적, 자동 비행(Go-to).
// 추적은 대상이 움직인 만큼 카메라와 목표점을 함께 옮긴다. 시간을 빠르게 돌려도 대상이 화면 중앙에 남는다.
// 자유 비행 모드에서는 CameraControls를 끄고 FreeFlyControls가 카메라를 움직인다.

const ORBIT_KEY_RATE = 1.2 // 라디안/초
const ZOOM_KEY_RATE = 1.5 // 거리 비율/초
const BOOST = 3

const ORIGIN = new Vector3()
const bodyPosition = (id, out) => {
  const p = id === 'sun' ? ORIGIN : bodyPositions.get(id)
  return out.set(p.x, p.y, p.z)
}

const target = new Vector3()
const cameraPosition = new Vector3()
const destination = new Vector3()
const forward = new Vector3()

const pressed = (code) => isPressed(code)

// drei는 enabled=false여도 매 프레임 update()를 불러 카메라를 내부 상태로 되돌린다.
// 자유 비행 중에는 FreeFlyControls가 카메라를 움직이므로 꺼져 있을 때는 갱신하지 않는다.
class GatedCameraControls extends CameraControlsImpl {
  update(delta) {
    return this.enabled ? super.update(delta) : false
  }
}

/** 카메라가 다른 곳(자유 비행)에서 움직였을 때 CameraControls의 내부 상태를 현재 카메라에 맞춘다 */
function syncToCamera(controls, camera, lookAt) {
  const p = camera.position
  controls.setLookAt(p.x, p.y, p.z, lookAt.x, lookAt.y, lookAt.z, false)
}

function pointAhead(camera, distance) {
  forward.set(0, 0, -1).applyQuaternion(camera.quaternion)
  return new Vector3().copy(camera.position).addScaledVector(forward, distance)
}

export default function OrbitCameraRig() {
  const controls = useRef(null)
  const flight = useRef(null)
  const get = useThree((state) => state.get)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const cameraMode = useSimStore((state) => state.cameraMode)
  const gotoRequest = useSimStore((state) => state.gotoRequest)

  const startFlight = (id) => {
    const c = controls.current
    if (!c) return
    const { scaleMode: mode } = useSimStore.getState()
    const startTarget = c.getTarget(new Vector3())
    const startPosition = c.getPosition(new Vector3())
    bodyPosition(id, destination)
    const body = BODIES[id]
    const radius = sceneRadius(body.radiusKm, mode)
    // 고리가 있으면 고리 전체가 화면에 들어오도록 바깥 반지름을 기준으로 한다
    const extent = body.rings ? (radius * body.rings.outerKm) / body.radiusKm : radius
    const endDistance = arrivalDistance(extent)
    const direction = startPosition.clone().sub(startTarget)
    if (direction.lengthSq() === 0) direction.set(0, 0.5, 1)
    flight.current = {
      id,
      elapsed: 0,
      duration: gotoDuration(startPosition.distanceTo(destination), endDistance),
      startTarget,
      startDistance: Math.max(startPosition.distanceTo(startTarget), endDistance),
      endDistance,
      direction: direction.normalize(),
    }
    useSimStore.getState().setFollowId(null)
  }

  // 자동 비행 요청. 자유 비행 중이었다면 궤도 모드로 바꾸고 현재 시선에서 출발한다
  useEffect(() => {
    if (!gotoRequest || !controls.current) return
    const { camera } = get()
    const state = useSimStore.getState()
    if (state.cameraMode === 'fly') {
      syncToCamera(controls.current, camera, pointAhead(camera, Math.max(camera.position.length() * 0.1, 1e-4)))
      state.setCameraMode('orbit')
    }
    startFlight(gotoRequest.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- startFlight는 ref만 쓰는 함수라 매 렌더 새로 만들어도 동작이 같다
  }, [gotoRequest, get])

  // 모드 전환: 화면이 튀지 않게 현재 카메라 자세를 그대로 이어받는다
  useEffect(() => {
    if (cameraMode === 'fly') {
      flight.current = null
      useSimStore.getState().setFollowId(null)
      return
    }
    if (flight.current || !controls.current) return // 자동 비행이 모드를 바꾼 경우는 비행이 이어서 처리한다
    const { camera } = get()
    const { selectedId } = useSimStore.getState()
    if (selectedId) {
      // 선택한 천체가 있으면 그 천체를 중심으로 돌 수 있게 한다
      syncToCamera(controls.current, camera, bodyPosition(selectedId, new Vector3()))
      useSimStore.getState().setFollowId(selectedId)
    } else {
      syncToCamera(controls.current, camera, pointAhead(camera, Math.max(camera.position.length() * 0.5, 1e-4)))
    }
  }, [cameraMode, get])

  // 스케일 모드를 바꾸면 거리 단위가 달라지므로, 따라가던 천체가 있으면 다시 날아가고 없으면 전체 보기로
  useEffect(() => {
    if (useSimStore.getState().cameraMode === 'fly') return
    const { followId, selectedId } = useSimStore.getState()
    const id = followId ?? (flight.current ? flight.current.id : null)
    if (id) {
      startFlight(id)
      return
    }
    if (!selectedId) {
      const [x, y, z] = DEFAULT_VIEW[scaleMode]
      controls.current?.setLookAt(x, y, z, 0, 0, 0, true)
    }
  }, [scaleMode])

  // 사용자가 직접 끌거나 확대하면 자동 비행을 멈추고 그 천체를 따라간다
  useEffect(() => {
    const c = controls.current
    if (!c) return
    const onControlStart = () => {
      if (!flight.current) return
      const { id } = flight.current
      flight.current = null
      useSimStore.getState().setFollowId(id)
    }
    c.addEventListener('controlstart', onControlStart)
    return () => c.removeEventListener('controlstart', onControlStart)
  }, [])

  useFrame((_, rawDelta) => {
    const c = controls.current
    if (!c || useSimStore.getState().cameraMode !== 'orbit') return
    const delta = Math.min(rawDelta, 0.1)

    const f = flight.current
    if (f) {
      f.elapsed += delta
      const s = easeInOutCubic(f.elapsed / f.duration)
      bodyPosition(f.id, destination)
      target.lerpVectors(f.startTarget, destination, s)
      cameraPosition.copy(target).addScaledVector(f.direction, logLerp(f.startDistance, f.endDistance, s))
      c.setLookAt(cameraPosition.x, cameraPosition.y, cameraPosition.z, target.x, target.y, target.z, false)
      if (f.elapsed >= f.duration) {
        flight.current = null
        useSimStore.getState().setFollowId(f.id)
      }
      return
    }

    const { followId } = useSimStore.getState()
    if (followId) {
      bodyPosition(followId, destination)
      c.moveTo(destination.x, destination.y, destination.z, false)
    }

    // 키보드: A/D·←/→ 좌우 회전, Space/Shift 위아래 회전, W/S·↑/↓ 확대·축소, X 빠르게
    const boost = isPressed('KeyX') ? BOOST : 1
    const azimuth = axisValue(pressed, ['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft'])
    const polar = axisValue(pressed, ['Space'], ['ShiftLeft', 'ShiftRight', 'KeyC'])
    const zoom = axisValue(pressed, ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown'])
    if (azimuth || polar) c.rotate(-azimuth * ORBIT_KEY_RATE * boost * delta, -polar * ORBIT_KEY_RATE * boost * delta, false)
    if (zoom) c.dolly(c.distance * (1 - Math.exp(-zoom * ZOOM_KEY_RATE * boost * delta)), false)
  }, -1)

  return <CameraControls impl={GatedCameraControls} ref={controls} makeDefault minDistance={0} enabled={cameraMode === 'orbit'} />
}
