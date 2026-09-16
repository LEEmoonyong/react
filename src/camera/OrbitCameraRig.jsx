import { CameraControls } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import { BODIES } from '../data/bodies.js'
import { bodyPositions } from '../sim/bodyPositions.js'
import { DEFAULT_VIEW, sceneRadius } from '../sim/scale.js'
import { useSimStore } from '../store/useSimStore.js'
import { arrivalDistance, easeInOutCubic, gotoDuration, logLerp } from './math/gotoPath.js'

// 궤도 모드 카메라: 대상 주위 회전·확대, 천체 추적, 자동 비행(Go-to).
// 추적은 대상이 움직인 만큼 카메라와 목표점을 함께 옮긴다. 시간을 빠르게 돌려도 대상이 화면 중앙에 남는다.

const ORIGIN = new Vector3()
const bodyPosition = (id, out) => {
  const p = id === 'sun' ? ORIGIN : bodyPositions.get(id)
  return out.set(p.x, p.y, p.z)
}

const target = new Vector3()
const cameraPosition = new Vector3()
const destination = new Vector3()

export default function OrbitCameraRig() {
  const controls = useRef(null)
  const flight = useRef(null)
  const scaleMode = useSimStore((state) => state.scaleMode)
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

  // 자동 비행 요청
  useEffect(() => {
    if (gotoRequest) startFlight(gotoRequest.id)
  }, [gotoRequest])

  // 스케일 모드를 바꾸면 거리 단위가 달라지므로, 따라가던 천체가 있으면 다시 날아가고 없으면 전체 보기로
  useEffect(() => {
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

  useFrame((_, delta) => {
    const c = controls.current
    if (!c) return

    const f = flight.current
    if (f) {
      f.elapsed += Math.min(delta, 0.1)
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
  }, -1)

  return <CameraControls ref={controls} makeDefault minDistance={0} />
}
