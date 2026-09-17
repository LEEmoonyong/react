import { CameraControls, CameraControlsImpl } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import { BODIES } from '../data/bodies.js'
import { getNearbyStars, isPlanetKey, isStarKey, starSceneRadius, starScenePosition } from '../sim/nearbyStars.js'
import { planetSceneRadius, planetScenePosition, systemSceneExtent } from '../sim/exoplanetScene.js'
import { simClock } from '../sim/simClock.js'
import { galacticDirectionScene, galaxySceneRadius, galaxyScenePosition, isGalaxyKey } from '../sim/galaxyScene.js'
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
const planetScratch = {}
// 천체 또는 근처 항성('star:ID')의 씬 위치
const bodyPosition = (id, out) => {
  const { scaleMode } = useSimStore.getState()
  const p =
    id === 'sun'
      ? ORIGIN
      : isStarKey(id)
        ? starScenePosition(id, scaleMode)
        : isGalaxyKey(id)
          ? galaxyScenePosition(scaleMode)
          : isPlanetKey(id)
            ? planetScenePosition(id, scaleMode, simClock.jdTT, planetScratch)
            : bodyPositions.get(id)
  return p ? out.set(p.x, p.y, p.z) : out.set(0, 0, 0)
}

// 별은 실제 반지름으로는 너무 작아 보이므로 빛 번짐까지 보이도록 반지름의 30배를 기준으로 도착한다
const STAR_VIEW_FACTOR = 30

const DEG = Math.PI / 180
const UP = new Vector3(0, 1, 0)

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

/**
 * 자동 비행이 끝났을 때 대상에서 카메라 쪽을 향하는 방향 (투어에서 보기 좋은 각도를 고를 때 쓴다).
 * view.from:
 *   'north'      황도 북쪽 위에서 내려다보기 (기본 고도 75도)
 *   'sunSide'    태양 방향과 직각인 옆에서 보기 — 낮과 밤의 경계가 세로로 보인다 (기본 고도 15도)
 *   'sun'        태양 쪽에서 보기 — 밝은 면 (기본 고도 10도)
 *   'fromParent' 모행성 쪽에서 위성 보기 — 모행성에서 본 위상 (기본 고도 5도)
 * view.elevationDeg: 궤도면 위로 올려다보는 각, view.side: sunSide에서 -1이면 반대편
 * view.direction: [x, y, z] 대상에서 카메라 쪽 방향을 직접 줄 때 (예: 알파 센타우리에서 태양 보기)
 */
function viewDirection(view, id, targetPosition, currentDirection) {
  const elevation = Math.min(view.elevationDeg ?? { north: 75, sunSide: 15, sun: 10, fromParent: 5 }[view.from] ?? 20, 85) * DEG
  const base = new Vector3()
  if (view.direction) {
    base.fromArray(view.direction)
    if (base.lengthSq() > 1e-12) return base.normalize() // 방향을 직접 준 경우 고도를 더하지 않는다
  }
  if (view.from === 'sunSide' || view.from === 'sun') {
    const toSun = targetPosition.clone().negate().setY(0)
    if (toSun.lengthSq() < 1e-12) toSun.set(1, 0, 0)
    toSun.normalize()
    base.copy(view.from === 'sun' ? toSun : new Vector3().crossVectors(UP, toSun).multiplyScalar(view.side ?? 1))
  } else if (view.from === 'fromParent' && BODIES[id]?.parent) {
    base.copy(bodyPosition(BODIES[id].parent, new Vector3()).sub(targetPosition))
  } else {
    base.copy(currentDirection).setY(0)
  }
  if (base.lengthSq() < 1e-12) base.set(0, 0, 1)
  base.normalize()
  return base.multiplyScalar(Math.cos(elevation)).addScaledVector(UP, Math.sin(elevation)).normalize()
}

export default function OrbitCameraRig() {
  const controls = useRef(null)
  const flight = useRef(null)
  const get = useThree((state) => state.get)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const cameraMode = useSimStore((state) => state.cameraMode)
  const gotoRequest = useSimStore((state) => state.gotoRequest)

  const startFlight = (id, requestedView = null) => {
    // 은하는 시점을 정하지 않으면 나선팔이 보이도록 은하 북극 쪽에서 비스듬히 내려다본다
    let view = requestedView
    if (isGalaxyKey(id) && !view) {
      const d = galacticDirectionScene(180, 55)
      view = { direction: [d.x, d.y, d.z] }
    }
    const c = controls.current
    if (!c) return
    const { scaleMode: mode } = useSimStore.getState()
    const startTarget = c.getTarget(new Vector3())
    const startPosition = c.getPosition(new Vector3())
    bodyPosition(id, destination)
    const body = BODIES[id]
    let extent
    if (body) {
      // 고리가 있으면 고리 전체가, 탐사선은 크게 그린 모형이 화면에 들어오도록 한다
      const radius = sceneRadius(body.viewRadiusKm ?? body.radiusKm, mode)
      extent = body.rings ? (radius * body.rings.outerKm) / body.radiusKm : radius
    } else if (isGalaxyKey(id)) {
      extent = galaxySceneRadius(mode) * 0.5 // 도착 거리(4배)에서 은하 원반이 화면을 거의 채운다
    } else if (isPlanetKey(id)) {
      // 행성과 주인 별이 함께 보이도록 행성–별 거리의 일부를 기준으로 한다
      const planet = getNearbyStars().planetByKey.get(id)
      extent = planet ? Math.max(planetSceneRadius(planet, mode) * 8, systemSceneExtent({ planets: [planet] }, mode) * 0.75) : 1
    } else {
      // 행성이 있는 별은 행성계 전체가 보이게 (빛 번짐 대신 행성 궤도 크기를 기준으로)
      const system = getNearbyStars().systemByStarKey.get(id)
      const starRadius = starSceneRadius(id, mode)
      extent = system ? Math.max(starRadius * 3, systemSceneExtent(system, mode) * 0.45) : starRadius * STAR_VIEW_FACTOR
    }
    const endDistance = view?.distance ?? (view?.distanceFactor ? extent * view.distanceFactor : arrivalDistance(extent))
    const startDirection = startPosition.clone().sub(startTarget)
    if (startDirection.lengthSq() === 0) startDirection.set(0, 0.5, 1)
    startDirection.normalize()
    flight.current = {
      id,
      view,
      scaleMode: mode,
      elapsed: 0,
      duration: gotoDuration(startPosition.distanceTo(destination), endDistance),
      startTarget,
      startDistance: Math.max(startPosition.distanceTo(startTarget), endDistance),
      endDistance,
      startDirection,
      endDirection: view ? viewDirection(view, id, destination, startDirection) : startDirection.clone(),
      direction: new Vector3(),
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
    } else if (state.cameraMode === 'ground') {
      // 지표면 관측에서 하늘에 없는 천체(탐사선 등)로 가면 궤도 모드로 돌아가 날아간다.
      // 카메라 제어기는 관측 모드에 들어가기 전 자세를 그대로 갖고 있어 동기화하지 않는다.
      state.setCameraMode('orbit')
    }
    startFlight(gotoRequest.id, gotoRequest.view)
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
    // 같은 렌더에서 새 스케일로 비행을 이미 시작했다면(투어가 스케일과 카메라를 함께 바꾼 경우) 그대로 둔다
    if (flight.current?.scaleMode === scaleMode) return
    const id = followId ?? (flight.current ? flight.current.id : null)
    if (id) {
      // 투어처럼 보는 각도를 정한 비행이었다면 같은 각도로 다시 날아간다.
      // 거리를 씬 단위로 정해 둔 시점(예: 4광년 밖에서 태양 보기)은 다른 스케일에서 뜻이 달라지므로 거리만 버린다.
      const view = flight.current?.id === id ? flight.current.view : null
      startFlight(id, view?.distance ? { ...view, distance: undefined } : view)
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
      // 보는 방향도 출발 방향에서 도착 방향으로 서서히 바꾼다
      f.direction.lerpVectors(f.startDirection, f.endDirection, s)
      if (f.direction.lengthSq() < 1e-8) f.direction.copy(f.endDirection)
      f.direction.normalize()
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
