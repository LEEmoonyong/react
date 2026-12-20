import { Html, Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AdditiveBlending, CanvasTexture, Color, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import { onStage, useLabStore } from '../../lab/labStore.js'
import { SECONDS_PER_DAY } from '../../astro/constants.js'
import { BODIES } from '../../data/bodies.js'
import { DESTINATIONS, LANDINGS } from '../../lab/parts.js'
import { shipStates, shipScenePosition } from '../../lab/shipScene.js'
import { craftPosition } from '../../lab/trajectory.js'
import { sub } from '../../lab/vec.js'
import { bodyPositions } from '../../sim/bodyPositions.js'
import { shipSceneSize } from '../../lab/shipSize.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { bodyPointerHandlers } from '../bodies/bodyPointer.js'
import LandingGear from './LandingGear.jsx'
import { LandingDust, LaunchSmoke } from './Smoke.jsx'
import ShipModel from './ShipModel.jsx'

// 실험실에서 발사한 우주선: 모형, 비행 경로, 실패했을 때의 섬광, 이름표.

const UP = new Vector3(0, 1, 0)
const direction = new Vector3()
const rotation = new Quaternion()
const FLASH_SECONDS = 3

let flashTexture = null
function getFlashTexture() {
  if (flashTexture) return flashTexture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')
  const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  // 가장자리가 끊겨 보이지 않게 바깥으로 갈수록 아주 옅어진다
  for (let i = 0; i <= 12; i++) {
    const r = i / 12
    gradient.addColorStop(r, `rgba(255,${Math.round(235 - 150 * r)},${Math.round(190 - 160 * r)},${(1 - r) ** 2.6})`)
  }
  g.fillStyle = gradient
  g.fillRect(0, 0, 128, 128)
  flashTexture = new CanvasTexture(canvas)
  flashTexture.colorSpace = SRGBColorSpace
  return flashTexture
}

function Ship({ mission, selected }) {
  const group = useRef(null)
  const tilt = useRef(null)
  const flash = useRef(null)
  const blast = useRef(null)
  const flashMaterial = useRef(null)
  const flashAge = useRef(1e6)
  const wasVisible = useRef(false)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const showLabels = useSimStore((state) => state.showLabels)
  const size = shipSceneSize(scaleMode)
  const [look, setLook] = useState({ dropped: 0, boosters: true, fairing: true, burning: false, visible: false, epoch: 0 })
  const lastJd = useRef(null)

  useFrame((_, delta) => {
    const state = shipStates.get(mission.id)
    if (!group.current || !tilt.current) return
    if (!state) {
      group.current.visible = false
      return
    }
    group.current.visible = true
    group.current.position.set(state.position.x, state.position.y, state.position.z)
    direction.set(state.up.x, state.up.y, state.up.z)
    rotation.setFromUnitVectors(UP, direction)
    if (wasVisible.current && state.visible) tilt.current.quaternion.slerp(rotation, Math.min(delta * 6, 1))
    else tilt.current.quaternion.copy(rotation)

    // 시각을 건너뛰었으면 모형을 새로 만들어, 그동안 떨어진 단이 한꺼번에 흩어져 보이지 않게 한다
    const moved = lastJd.current === null ? Infinity : Math.abs(simClock.jdTT - lastJd.current) * SECONDS_PER_DAY
    const jumped = moved > Math.abs(simClock.rate) * Math.max(delta, 0.05) * 4 + 5
    lastJd.current = simClock.jdTT
    const { dropped, boosters, fairing, burning, visible } = state
    if (jumped || ['dropped', 'boosters', 'fairing', 'burning', 'visible'].some((name) => state[name] !== look[name])) {
      setLook({ dropped, boosters, fairing, burning, visible, epoch: look.epoch + (jumped ? 1 : 0) })
    }

    // 방금 실패했으면 섬광을 터뜨린다 (시간을 되감거나 건너뛴 경우는 제외)
    if (wasVisible.current && !visible && !mission.outcome.success && simClock.jdTT >= mission.outcome.endJd) flashAge.current = 0
    wasVisible.current = visible
    flashAge.current += delta
    if (blast.current) {
      blast.current.visible = state.blast > 0
      const s = size * 1.1 * state.blast * (0.92 + 0.08 * Math.sin(performance.now() * 0.06))
      blast.current.scale.set(s, s, 1)
    }
    const t = flashAge.current / FLASH_SECONDS
    if (flash.current) {
      flash.current.visible = t < 1
      const s = size * (1 + 4 * Math.sqrt(Math.min(t, 1)))
      flash.current.scale.set(s, s, 1)
      if (flashMaterial.current) flashMaterial.current.opacity = Math.max(1 - t, 0) ** 1.5
    }
  })

  const { plan, design } = mission
  const landing = plan.mission === 'land'
  return (
    <>
    <LaunchSmoke mission={mission} size={size} mode={scaleMode} />
    <group ref={group}>
      <group ref={tilt} {...bodyPointerHandlers(mission.id)} visible={look.visible}>
        <group scale={size}>
          <ShipModel key={look.epoch} design={design} rocket={mission.stats.rocket} dropped={look.dropped} boosters={look.boosters} fairing={look.fairing} burning={look.burning} />
        </group>
        {landing && (
          <group scale={size * 0.75} position={[0, size * 0.25, 0]}>
            <LandingGear missionId={mission.id} style={design.style} glow={getFlashTexture()} />
          </group>
        )}
        {landing && (
          <group scale={size}>
            <LandingDust plan={plan} color={BODIES[plan.destination].color} retro={LANDINGS[design.landing].retro} />
          </group>
        )}
      </group>
      <sprite ref={blast} visible={false} raycast={() => null}>
        <spriteMaterial map={getFlashTexture()} color={[1.6, 1.45, 1.3]} blending={AdditiveBlending} transparent depthWrite={false} />
      </sprite>
      <sprite ref={flash} visible={false} raycast={() => null}>
        <spriteMaterial ref={flashMaterial} map={getFlashTexture()} color={[1.8, 1.6, 1.4]} blending={AdditiveBlending} transparent depthWrite={false} />
      </sprite>
      {look.visible && (showLabels || selected) && (
        <Html zIndexRange={[0, 0]} style={{ pointerEvents: 'none' }}>
          <span className={`ship-label ${selected ? 'is-selected' : ''}`}>
            <i style={{ background: mission.design.style.trail }} />
            {mission.design.name}
          </span>
        </Html>
      )}
    </group>
    </>
  )
}

// ── 비행 경로 ─────────────────────────────────────────────────────────────

/** 양 끝(출발·도착)을 촘촘하게 나눈 시각 */
function denseTimes(from, to, half = 150) {
  const middle = (from + to) / 2
  const times = []
  for (let i = 0; i <= half; i++) times.push(from + (middle - from) * (i / half) ** 3.2)
  for (let i = half - 1; i >= 0; i--) times.push(to - (to - middle) * (i / half) ** 3.2)
  return times
}

const evenTimes = (from, to, count) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count)

/** 착륙 직전에는 하강 곡선이 꺾여 보이지 않게 더 촘촘히 나눈다 */
function cruiseTimes(plan) {
  const times = denseTimes(plan.injectJd, plan.arriveJd)
  if (plan.mission !== 'land') return times
  const descent = plan.arriveJd - 1500 / SECONDS_PER_DAY
  return [...times.filter((t) => t < descent), ...evenTimes(descent, plan.arriveJd, 100)]
}

/** 경로 조각 { anchor: 'earth'|'target'|null, times, points } */
function buildPaths(mission, mode) {
  const { plan, outcome } = mission
  const moon = plan.destination === 'moon'
  const pieces = [
    { anchor: 'earth', times: evenTimes(plan.launchJd, plan.injectJd, 120) },
    { anchor: moon ? 'earth' : null, times: cruiseTimes(plan) },
  ]
  if (plan.mission === 'orbit') pieces.push({ anchor: 'target', times: evenTimes(plan.arriveJd, plan.arriveJd + plan.orbitPeriodDays, 120) })
  if (plan.mission === 'flyby') {
    const after = moon ? 4 : Math.min((plan.arriveJd - plan.injectJd) * 0.4, 1500)
    pieces.push({ anchor: moon ? 'earth' : null, times: evenTimes(0, 1, 120).map((s) => plan.arriveJd + after * s ** 2.5) })
  }
  // 실패가 드러난 뒤에는 실패한 곳까지만 그린다
  const end = mission.revealed && !outcome.success ? outcome.endJd : Infinity
  return pieces
    .map((piece) => ({ ...piece, times: piece.times.filter((t) => t <= end) }))
    .filter((piece) => piece.times.length > 1)
    .map((piece) => ({
      ...piece,
      points: piece.times.map((t) => {
        const state = craftPosition(plan, t)
        const { position } = shipScenePosition(plan, state, mode)
        if (!piece.anchor) return [position.x, position.y, position.z]
        const body = piece.anchor === 'earth' ? state.earth : state.target
        const center = shipScenePosition(plan, { ...state, helio: body }, mode)
        const p = sub(position, center.anchor ?? center.position)
        return [p.x, p.y, p.z]
      }),
    }))
}

function PathPiece({ piece, color, destination }) {
  const line = useRef(null)
  const group = useRef(null)
  const last = useRef(-1)
  const base = useMemo(() => new Color(color), [color])
  const initial = useMemo(() => piece.points.map(() => [base.r * 0.3, base.g * 0.3, base.b * 0.3]), [piece, base])
  useEffect(() => {
    last.current = -1
  }, [piece, base])

  useFrame(() => {
    if (piece.anchor && group.current) {
      const p = bodyPositions.get(piece.anchor === 'earth' ? 'earth' : destination)
      group.current.position.set(p.x, p.y, p.z)
    }
    if (!line.current) return
    let passed = 0
    while (passed < piece.times.length && piece.times[passed] <= simClock.jdTT) passed += 1
    if (passed === last.current) return
    last.current = passed
    const colors = new Float32Array(piece.points.length * 3)
    for (let i = 0; i < piece.points.length; i++) {
      const k = i < passed ? 1.1 : 0.3
      colors[i * 3] = base.r * k
      colors[i * 3 + 1] = base.g * k
      colors[i * 3 + 2] = base.b * k
    }
    line.current.geometry.setColors(colors)
  })

  return (
    <group ref={group}>
      <Line ref={line} points={piece.points} vertexColors={initial} lineWidth={2} transparent depthWrite={false} raycast={() => null} />
    </group>
  )
}

function ShipPath({ mission }) {
  const group = useRef(null)
  useFrame(() => {
    if (group.current) group.current.visible = shipStates.get(mission.id)?.present ?? false
  })
  const scaleMode = useSimStore((state) => state.scaleMode)
  const { plan, outcome, revealed, design } = mission
  const pieces = useMemo(() => buildPaths({ plan, outcome, revealed }, scaleMode), [plan, outcome, revealed, scaleMode])
  return (
    <group ref={group}>
      {pieces.map((piece, i) => (
        <PathPiece key={i} piece={piece} color={design.style.trail} destination={plan.destination} />
      ))}
    </group>
  )
}

export default function LabShips() {
  const missions = useLabStore((state) => state.missions)
  const activeId = useLabStore((state) => state.activeId)
  const selectedId = useSimStore((state) => state.selectedId)
  const leavingId = useLabStore((state) => state.leavingId)
  // 임무가 끝난 우주선은 잠깐 뒤 경로와 함께 사라지고, 실험실 기록에만 남는다
  const shown = missions.filter((m) => DESTINATIONS[m.design.destination] && onStage(m, { activeId, leavingId }))
  return shown.map((mission) => (
    <group key={mission.id}>
      <Ship mission={mission} selected={mission.id === selectedId || mission.id === activeId} />
      <ShipPath mission={mission} />
    </group>
  ))
}
