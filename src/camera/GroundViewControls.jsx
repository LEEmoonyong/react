import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import { horizontalToScene } from '../astro/observer.js'
import { axisValue } from './math/flightMath.js'
import { isPressed } from '../input/keyboard.js'
import { groundView } from '../sim/groundState.js'
import { useSimStore } from '../store/useSimStore.js'

// 지표면 관측 시점: 끌어서 둘러보기, 휠로 시야각(확대), 방향키·WASD로 돌리기.
// 카메라 위치는 그대로 두고 방향과 시야각만 바꾼다. 하늘·땅은 카메라를 따라다니므로 위치는 상관없다.
// 이 모드에 들어갈 때 카메라 방향·시야각을 저장해 두었다가 나갈 때 되돌린다.

const DEFAULT_FOV = 50
const MIN_FOV = 3
const MAX_FOV = 110
const KEY_RATE = 50 // 도/초 (시야각 60°일 때)
const LOOK_DURATION = 0.8 // 초

const forward = new Vector3()
const pressed = (code) => isPressed(code)
const wrap360 = (deg) => ((deg % 360) + 360) % 360

export default function GroundViewControls() {
  const get = useThree((state) => state.get)
  const gl = useThree((state) => state.gl)
  const cameraMode = useSimStore((state) => state.cameraMode)
  const lookRequest = useSimStore((state) => state.groundLookRequest)
  const view = useRef({ azimuth: 180, altitude: 25, fov: 60 })
  const tween = useRef(null)

  // 들어갈 때 저장, 나갈 때 복원 (정리 함수는 다른 카메라 효과보다 먼저 실행된다)
  useEffect(() => {
    if (cameraMode !== 'ground') return undefined
    const { camera } = get()
    const saved = { quaternion: camera.quaternion.clone(), up: camera.up.clone(), fov: camera.fov }
    return () => {
      camera.quaternion.copy(saved.quaternion)
      camera.up.copy(saved.up)
      camera.fov = saved.fov || DEFAULT_FOV
      camera.updateProjectionMatrix()
    }
  }, [cameraMode, get])

  // 목록·정보 패널에서 "하늘에서 찾기"를 누르면 그 방향으로 돌린다
  useEffect(() => {
    if (!lookRequest) return
    const v = view.current
    // 짧은 쪽으로 돌도록 방위각 차이를 −180~180으로
    const delta = ((lookRequest.azimuth - v.azimuth + 540) % 360) - 180
    tween.current = {
      from: { azimuth: v.azimuth, altitude: v.altitude },
      delta: { azimuth: delta, altitude: Math.min(Math.max(lookRequest.altitude, -5), 89) - v.altitude },
      elapsed: 0,
    }
  }, [lookRequest])

  useEffect(() => {
    const canvas = gl.domElement
    const active = () => useSimStore.getState().cameraMode === 'ground'
    let dragging = null

    const onPointerDown = (event) => {
      if (!active() || event.button !== 0) return
      dragging = { x: event.clientX, y: event.clientY }
      tween.current = null
    }
    const onPointerMove = (event) => {
      if (!dragging || !active()) return
      const { size } = get()
      const degreesPerPixel = view.current.fov / size.height
      const v = view.current
      // 하늘을 손으로 끄는 느낌: 오른쪽으로 끌면 시선은 왼쪽(방위각 감소)
      v.azimuth = wrap360(v.azimuth - (event.clientX - dragging.x) * degreesPerPixel)
      v.altitude = Math.min(Math.max(v.altitude + (event.clientY - dragging.y) * degreesPerPixel, -30), 89)
      dragging = { x: event.clientX, y: event.clientY }
    }
    const onPointerUp = () => {
      dragging = null
    }
    const onWheel = (event) => {
      if (!active()) return
      event.preventDefault()
      const delta = event.deltaY || event.deltaX
      if (!delta) return
      view.current.fov = Math.min(Math.max(view.current.fov * (delta > 0 ? 1.1 : 1 / 1.1), MIN_FOV), MAX_FOV)
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('wheel', onWheel)
    }
  }, [gl, get])

  useFrame(({ camera }, rawDelta) => {
    if (useSimStore.getState().cameraMode !== 'ground') return
    const dt = Math.min(rawDelta, 0.1)
    const v = view.current

    const t = tween.current
    if (t) {
      t.elapsed += dt
      const s = Math.min(t.elapsed / LOOK_DURATION, 1)
      const ease = s * s * (3 - 2 * s)
      v.azimuth = wrap360(t.from.azimuth + t.delta.azimuth * ease)
      v.altitude = t.from.altitude + t.delta.altitude * ease
      if (s >= 1) tween.current = null
    }

    const rate = KEY_RATE * (v.fov / 60) * dt
    const turn = axisValue(pressed, ['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft'])
    const tilt = axisValue(pressed, ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown'])
    if (turn || tilt) tween.current = null
    v.azimuth = wrap360(v.azimuth + turn * rate)
    v.altitude = Math.min(Math.max(v.altitude + tilt * rate, -30), 89)

    if (camera.fov !== v.fov) {
      camera.fov = v.fov
      camera.updateProjectionMatrix()
    }
    horizontalToScene(v.altitude, v.azimuth, forward)
    camera.up.set(0, 1, 0)
    camera.lookAt(camera.position.x + forward.x, camera.position.y + forward.y, camera.position.z + forward.z)
    groundView.azimuth = v.azimuth
    groundView.altitude = v.altitude
    groundView.fov = v.fov
  }, -1)

  return null
}
