import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Quaternion, Vector3 } from 'three'
import { axisValue, clampPitchDelta, flightSpeed, nearestSurface, pickReferenceBody, resolveCollision, smoothingFactor } from './math/flightMath.js'
import { isPressed } from '../input/keyboard.js'
import { dragToLook, resetTouchFlight, takeTouchLook, touchFlight } from '../input/touchFlight.js'
import { pickAtScreenPoint, projectedRadiusPx } from '../scene/labels/labelLayout.js'
import { useSimStore } from '../store/useSimStore.js'
import { flightState, publishFlight, publishFlightThrottled } from './flightState.js'
import { GALAXY_KEY, galaxyScenePosition } from '../sim/galaxyScene.js'
import { starSpheres } from '../sim/nearbyStars.js'
import { sceneSpheres } from './sceneSpheres.js'
import { targetScenePosition } from './targetPosition.js'

// 자유 비행: WASD·방향키 이동, Space/Shift(또는 C) 상승·하강, 마우스 시점, 휠 속도, X 부스트.
// 터치 기기: 가상 조이스틱·버튼(TouchFlightControls), 화면 끌기로 시점, 짧게 누르면 그 자리 천체 고르기, 자이로.
// - 속도는 가장 가까운 천체 표면까지의 거리에 비례한다 (§5.5)
// - 천체 영향권 안에서는 그 천체와 함께 움직인다. 시간을 빠르게 돌려도 행성 곁에 머문다 (§5.6)
// - 천체 안으로 들어가지 않게 밀어낸다 (§5.7)

const DEG = Math.PI / 180
const MOUSE_SENSITIVITY = 0.0022 // 라디안/px
const MAX_PITCH = 89 * DEG
const ACCELERATION = 6 // 목표 속도에 다가가는 빠르기(1/초)
const ROLL_RATE = 1.2 // 라디안/초
const BOOST = 10
const AIM_RATE = 4 // 조준할 때 방향을 돌리는 빠르기(1/초)
const AIM_DONE_RAD = 0.3 * (Math.PI / 180)
const TAP_MAX_PX = 10
const TAP_MAX_MS = 350

const WORLD_UP = new Vector3(0, 1, 0)
const AXIS_X = new Vector3(1, 0, 0)
const AXIS_Y = new Vector3(0, 1, 0)
const AXIS_Z = new Vector3(0, 0, -1)

const rotation = new Quaternion()
const forward = new Vector3()
const move = new Vector3()
const desired = new Vector3()
const projected = new Vector3()
const aimTarget = new Vector3()
const aimQuaternion = new Quaternion()
const aimLook = new Vector3()

const pressed = (code) => isPressed(code)

// 은하 중심으로 날아갈 때도 다가갈수록 느려지도록 팽대부(반지름 1 kpc ≈ 2억 AU)를 속도 계산에 넣는다
const GALAXY_CORE_AU = 206_264_806

export default function FreeFlyControls() {
  const get = useThree((state) => state.get)
  const gl = useThree((state) => state.gl)
  const cameraMode = useSimStore((state) => state.cameraMode)
  const horizonLock = useSimStore((state) => state.horizonLock)

  const look = useRef({ dx: 0, dy: 0 })
  const velocity = useRef(new Vector3())
  const reference = useRef({ id: null, last: new Vector3() })
  const rightDragging = useRef(false)
  const touches = useRef(new Map())
  const aiming = useRef(false)

  // 자유 비행에 들어가거나 수평 고정으로 바꾸면 기울어진 화면(롤)을 바로잡는다
  useEffect(() => {
    if (cameraMode !== 'fly' || !horizonLock) return
    const { camera } = get()
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion)
    camera.up.copy(WORLD_UP)
    camera.lookAt(camera.position.x + forward.x, camera.position.y + forward.y, camera.position.z + forward.z)
  }, [cameraMode, horizonLock, get])

  // 궤도 모드로 돌아가면 마우스 잠금을 푼다
  useEffect(() => {
    if (cameraMode !== 'fly' && document.pointerLockElement) document.exitPointerLock()
    velocity.current.set(0, 0, 0)
    reference.current.id = null
    aiming.current = false
    resetTouchFlight()
  }, [cameraMode])

  useEffect(() => {
    const canvas = gl.domElement
    const isFlying = () => useSimStore.getState().cameraMode === 'fly'
    const isLocked = () => document.pointerLockElement === canvas

    // 화면의 한 점(기본은 조준점 = 가운데)에 있는 천체를 고른다
    const selectAtPoint = (point) => {
      const { camera, size } = get()
      const { width, height } = size
      const { scaleMode } = useSimStore.getState()
      const items = sceneSpheres(scaleMode).map(({ id, center, radius }) => {
        const distance = Math.hypot(
          camera.position.x - center.x,
          camera.position.y - center.y,
          camera.position.z - center.z,
        )
        projected.set(center.x, center.y, center.z).project(camera)
        return {
          id,
          x: ((projected.x + 1) / 2) * width,
          y: ((1 - projected.y) / 2) * height,
          radiusPx: projectedRadiusPx(radius, distance, camera.fov, height),
          distance,
          visible: projected.z < 1,
        }
      })
      const id = pickAtScreenPoint(items, point ?? { x: width / 2, y: height / 2 }, point ? 24 : 14)
      if (id) useSimStore.getState().select(id)
    }

    const onPointerDown = (event) => {
      if (!isFlying()) return
      // 터치: 끌면 시점, 짧게 누르면 그 자리의 천체 고르기 (포인터 락은 쓰지 않는다)
      if (event.pointerType === 'touch') {
        touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, time: performance.now() })
        return
      }
      if (event.button === 2) {
        rightDragging.current = true
        return
      }
      if (event.button !== 0) return
      if (isLocked()) selectAtPoint(null)
      // 포인터 락을 쓸 수 없는 환경(iframe 권한 등)에서는 우클릭 드래그로 시점을 돌린다
      else canvas.requestPointerLock?.()?.catch?.(() => {})
    }
    const onPointerUp = (event) => {
      const touch = touches.current.get(event.pointerId)
      if (touch) {
        touches.current.delete(event.pointerId)
        const moved = Math.hypot(event.clientX - touch.startX, event.clientY - touch.startY)
        if (isFlying() && moved < TAP_MAX_PX && performance.now() - touch.time < TAP_MAX_MS) {
          const rect = canvas.getBoundingClientRect()
          selectAtPoint({ x: event.clientX - rect.left, y: event.clientY - rect.top })
        }
        return
      }
      if (event.button === 2) rightDragging.current = false
    }
    const onPointerMove = (event) => {
      const touch = touches.current.get(event.pointerId)
      if (!touch || !isFlying()) return
      const { camera, size } = get()
      const look = dragToLook(event.clientX - touch.x, event.clientY - touch.y, size.height, camera.fov)
      // 마우스와 같은 방향: 오른쪽으로 끌면 오른쪽을, 위로 끌면 위를 본다
      touchFlight.yaw -= look.yaw
      touchFlight.pitch -= look.pitch * (useSimStore.getState().invertY ? -1 : 1)
      touch.x = event.clientX
      touch.y = event.clientY
    }
    const onMouseMove = (event) => {
      if (!isFlying() || !(isLocked() || rightDragging.current)) return
      look.current.dx += event.movementX
      look.current.dy += event.movementY
    }
    const onWheel = (event) => {
      if (!isFlying()) return
      event.preventDefault()
      // Shift를 누른 채(하강 중) 굴리면 브라우저가 가로 스크롤(deltaX)로 바꾸는 경우가 있다
      const delta = event.deltaY || event.deltaX
      if (!delta) return
      useSimStore.getState().stepSpeedLevel(delta < 0 ? 1 : -1)
    }
    const onContextMenu = (event) => {
      if (isFlying()) event.preventDefault()
    }
    const onLockChange = () => {
      flightState.pointerLocked = isLocked()
      publishFlight()
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('mousemove', onMouseMove)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    canvas.addEventListener('contextmenu', onContextMenu)
    document.addEventListener('pointerlockchange', onLockChange)
    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('mousemove', onMouseMove)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('contextmenu', onContextMenu)
      document.removeEventListener('pointerlockchange', onLockChange)
    }
  }, [gl, get])

  // 천체 갱신(-2) 다음, 렌더 전에 실행한다
  useFrame(({ camera }, rawDelta) => {
    const state = useSimStore.getState()
    if (state.cameraMode !== 'fly') {
      look.current.dx = 0
      look.current.dy = 0
      return
    }
    const dt = Math.min(rawDelta, 0.1) // 탭 전환 뒤 순간이동 방지
    const spheres = sceneSpheres(state.scaleMode)

    // 1) 기준 천체: 영향권 안이면 그 천체가 움직인 만큼 카메라도 옮긴다.
    //    시간을 크게 건너뛰어도 고정이 풀리지 않도록 먼저 옮기고 나서 기준 천체를 다시 고른다.
    const movingBodies = spheres.filter((sphere) => sphere.id !== 'sun')
    const previous = movingBodies.find((sphere) => sphere.id === reference.current.id)
    if (previous) {
      const { center } = previous
      camera.position.x += center.x - reference.current.last.x
      camera.position.y += center.y - reference.current.last.y
      camera.position.z += center.z - reference.current.last.z
    }
    const referenceId = pickReferenceBody(reference.current.id, camera.position, movingBodies)
    const referenceBody = movingBodies.find((sphere) => sphere.id === referenceId)
    if (referenceBody) reference.current.last.set(referenceBody.center.x, referenceBody.center.y, referenceBody.center.z)
    reference.current.id = referenceId

    // 2) 시점 회전 (마우스 + 터치 끌기·자이로)
    const { dx, dy } = look.current
    look.current.dx = 0
    look.current.dy = 0
    const touchLook = takeTouchLook()
    const yaw = -dx * MOUSE_SENSITIVITY + touchLook.yaw
    let pitch = -dy * MOUSE_SENSITIVITY * (state.invertY ? -1 : 1) + touchLook.pitch
    // 직접 돌리면 조준을 멈춘다
    if (dx || dy || touchLook.yaw || touchLook.pitch) aiming.current = false
    if (state.horizonLock) {
      camera.quaternion.premultiply(rotation.setFromAxisAngle(WORLD_UP, yaw))
      forward.set(0, 0, -1).applyQuaternion(camera.quaternion)
      pitch = clampPitchDelta(forward.y, pitch, MAX_PITCH)
      camera.quaternion.multiply(rotation.setFromAxisAngle(AXIS_X, pitch))
    } else {
      camera.quaternion.multiply(rotation.setFromAxisAngle(AXIS_Y, yaw))
      camera.quaternion.multiply(rotation.setFromAxisAngle(AXIS_X, pitch))
      const roll = axisValue(pressed, ['KeyQ'], ['KeyE']) * ROLL_RATE * dt
      if (roll) camera.quaternion.multiply(rotation.setFromAxisAngle(AXIS_Z, roll))
    }
    camera.quaternion.normalize()

    // 2-1) 조준: 고른 천체 쪽으로 방향을 부드럽게 돌린다 (수평 고정이면 화면이 기울지 않게)
    if (touchFlight.aimRequested) {
      touchFlight.aimRequested = false
      aiming.current = Boolean(state.selectedId)
    }
    if (aiming.current) {
      const target = targetScenePosition(state.selectedId, state.scaleMode)
      if (!target) aiming.current = false
      else {
        aimTarget.set(target.x, target.y, target.z)
        aimLook.copy(camera.up)
        if (state.horizonLock) camera.up.copy(WORLD_UP)
        const saved = camera.quaternion.clone()
        camera.lookAt(aimTarget)
        aimQuaternion.copy(camera.quaternion)
        camera.quaternion.copy(saved)
        camera.up.copy(aimLook)
        camera.quaternion.slerp(aimQuaternion, smoothingFactor(AIM_RATE, dt))
        if (camera.quaternion.angleTo(aimQuaternion) < AIM_DONE_RAD) aiming.current = false
      }
    }

    // 3) 이동: 카메라 기준 방향, 거리 비례 속도, 관성
    move.set(
      axisValue(pressed, ['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']) + touchFlight.stick.x,
      axisValue(pressed, ['Space'], ['ShiftLeft', 'ShiftRight', 'KeyC']) + touchFlight.vertical,
      axisValue(pressed, ['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']) - touchFlight.stick.z, // 카메라 앞쪽은 -Z
    )
    // 조이스틱은 조금 밀면 느리게 가도록 크기를 살리고, 1을 넘을 때만 줄인다
    if (move.lengthSq() > 1) move.normalize()
    // 근처 항성도 속도·충돌 계산에 넣는다 (별 사이를 날 때 가까운 별에서 느려지도록)
    const stars = state.showNearbyStars ? starSpheres(state.scaleMode) : []
    const nearestBody = nearestSurface(camera.position, spheres)
    const nearestStar = stars.length ? nearestSurface(camera.position, stars) : null
    let nearest = nearestStar && nearestStar.surfaceDistance < nearestBody.surfaceDistance ? nearestStar : nearestBody
    if (state.showGalaxy && state.scaleMode === 'real') {
      const core = nearestSurface(camera.position, [{ id: GALAXY_KEY, center: galaxyScenePosition('real'), radius: GALAXY_CORE_AU }])
      if (core.surfaceDistance > 0 && core.surfaceDistance < nearest.surfaceDistance) nearest = core
    }
    const speed = flightSpeed(nearest.surfaceDistance, state.speedLevel, isPressed('KeyX') || touchFlight.boost ? BOOST : 1)
    desired.copy(move).applyQuaternion(camera.quaternion).multiplyScalar(speed)
    velocity.current.lerp(desired, smoothingFactor(ACCELERATION, dt))
    camera.position.addScaledVector(velocity.current, dt)

    // 4) 천체 표면 관통 방지
    resolveCollision(camera.position, velocity.current, spheres)
    if (nearestStar) resolveCollision(camera.position, velocity.current, stars)

    flightState.referenceId = referenceId
    flightState.nearestId = nearest.id
    flightState.surfaceDistance = nearest.surfaceDistance
    flightState.speed = velocity.current.length()
    flightState.aiming = aiming.current
    publishFlightThrottled(performance.now())
  }, -1)

  return null
}
