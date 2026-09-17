import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import { DoubleSide } from 'three'
import { planetKind } from '../../astro/exoplanets.js'
import { planetLocalScene, planetOrbitPoints, planetSceneRadius, orbitPlaneCircle } from '../../sim/exoplanetScene.js'
import { isPlanetKey, starScenePosition, useNearbyStars } from '../../sim/nearbyStars.js'
import { sceneToRealAU, toScene } from '../../sim/scale.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import TextSprite from '../labels/TextSprite.jsx'

// 외계행성계: 카메라가 주인 별 가까이(실제 거리 3,000 AU 안) 가거나 그 별·행성을 고르면
// 궤도선, 생명 가능 지대(초록 띠), 행성(종류별 색, 화면에서 몇 픽셀 이상)과 이름을 그린다.
// 궤도의 기울기는 지구에서 본 하늘 기준이라, 통과 행성은 지구 쪽에서 보면 옆으로 누워 있다.

const SHOW_WITHIN_AU = 3000
const MIN_PIXEL_FRACTION = 0.005 // 행성이 화면에서 차지하는 최소 크기 (카메라 거리 대비)

const cameraReal = {}
const scratch = {}

/** 생명 가능 지대 띠: 두 원 사이를 삼각형으로 채운다 */
function HabitableZone({ system, inclinationDeg, scaleMode }) {
  const geometry = useMemo(() => {
    const { inner, outer } = system.habitableZone
    const a = orbitPlaneCircle(inner, inclinationDeg, system, scaleMode, 96)
    const b = orbitPlaneCircle(outer, inclinationDeg, system, scaleMode, 96)
    const positions = []
    for (let k = 0; k < a.length - 1; k++) {
      positions.push(...a[k], ...b[k], ...a[k + 1], ...a[k + 1], ...b[k], ...b[k + 1])
    }
    return new Float32Array(positions)
  }, [system, inclinationDeg, scaleMode])

  return (
    <mesh renderOrder={-2}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[geometry, 3]} />
      </bufferGeometry>
      <meshBasicMaterial color="#3fbf6a" transparent opacity={0.09} side={DoubleSide} depthWrite={false} />
    </mesh>
  )
}

function Planet({ planet, system, scaleMode, selected }) {
  const group = useRef(null)
  const sphere = useRef(null)
  const kind = planetKind(planet.radiusEarth)
  const radius = planetSceneRadius(planet, scaleMode)

  useFrame(({ camera }) => {
    if (!group.current) return
    planetLocalScene(planet, system, scaleMode, simClock.jdTT, scratch)
    group.current.position.set(scratch.x, scratch.y, scratch.z)
    // 실제 크기로는 점보다 작으므로 화면에서 몇 픽셀은 되게 키운다
    group.current.updateWorldMatrix(true, false)
    const world = group.current.matrixWorld.elements
    const distance = Math.hypot(camera.position.x - world[12], camera.position.y - world[13], camera.position.z - world[14])
    sphere.current?.scale.setScalar(Math.max(radius, distance * MIN_PIXEL_FRACTION) / radius)
  })

  const onClick = (event) => {
    if (event.delta > 4) return
    event.stopPropagation()
    useSimStore.getState().select(planet.key)
  }

  return (
    <group ref={group}>
      <mesh ref={sphere} onClick={onClick}>
        <sphereGeometry args={[radius, 16, 12]} />
        <meshBasicMaterial color={selected ? '#ffffff' : kind.color} />
      </mesh>
      <TextSprite text={`   ${planet.letter}`} position={[0, 0, 0]} height={selected ? 0.02 : 0.016} color={selected ? '#ffffff' : kind.color} />
    </group>
  )
}

function System({ system, scaleMode, selectedId }) {
  const host = starScenePosition(system.starKey, scaleMode)
  const orbits = useMemo(
    () => system.planets.map((planet) => ({ planet, points: planetOrbitPoints(planet, system, scaleMode) })),
    [system, scaleMode],
  )
  if (!host) return null
  // 생명 가능 지대는 가장 안쪽 행성의 궤도면에 그린다
  const inclination = system.planets[0]?.inclinationDeg ?? 90

  return (
    <group position={[host.x, host.y, host.z]}>
      {system.habitableZone && <HabitableZone system={system} inclinationDeg={inclination} scaleMode={scaleMode} />}
      {orbits.map(({ planet, points }) => (
        <Line
          key={planet.key}
          points={points}
          color={planetKind(planet.radiusEarth).color}
          lineWidth={planet.key === selectedId ? 2 : 1}
          transparent
          opacity={planet.key === selectedId ? 0.9 : 0.45}
          depthWrite={false}
        />
      ))}
      {system.planets.map((planet) => (
        <Planet key={planet.key} planet={planet} system={system} scaleMode={scaleMode} selected={planet.key === selectedId} />
      ))}
    </group>
  )
}

/** 카메라 가까이 있는 행성계 id (0.5초마다 갱신) */
function useNearbySystemIds(systems, byKey, scaleMode) {
  const [ids, setIds] = useState([])
  const elapsed = useRef(1)
  useFrame(({ camera }, delta) => {
    elapsed.current += delta
    if (elapsed.current < 0.5 || !systems.length) return
    elapsed.current = 0
    sceneToRealAU(camera.position, scaleMode, cameraReal)
    const near = []
    for (const system of systems) {
      const star = byKey.get(system.starKey)
      const p = toScene(star.position, 'real', scratch)
      if (Math.hypot(p.x - cameraReal.x, p.y - cameraReal.y, p.z - cameraReal.z) < SHOW_WITHIN_AU) near.push(system.id)
    }
    setIds((previous) => (previous.length === near.length && previous.every((id, i) => id === near[i]) ? previous : near))
  })
  return ids
}

export default function ExoplanetSystems() {
  const { systems, systemByStarKey, systemById, planetByKey, byKey } = useNearbyStars()
  const scaleMode = useSimStore((state) => state.scaleMode)
  const selectedId = useSimStore((state) => state.selectedId)
  const nearIds = useNearbySystemIds(systems, byKey, scaleMode)

  const selectedSystem = isPlanetKey(selectedId)
    ? systemById.get(planetByKey.get(selectedId)?.systemId)
    : systemByStarKey.get(selectedId)
  const visible = nearIds.map((id) => systemById.get(id))
  if (selectedSystem && !nearIds.includes(selectedSystem.id)) visible.push(selectedSystem)

  return visible.map((system) => <System key={system.id} system={system} scaleMode={scaleMode} selectedId={selectedId} />)
}
