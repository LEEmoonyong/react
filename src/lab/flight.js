import { SECONDS_PER_DAY } from '../astro/constants.js'
import { simClock } from '../sim/simClock.js'
import { sceneDistance } from '../sim/scale.js'
import { useSimStore } from '../store/useSimStore.js'
import { engineExperience, SHIP_PREFIX, useLabStore } from './labStore.js'
import { applyFix, evaluate, rollOutcome } from './mission.js'
import { paceRate, shipScenePosition } from './shipScene.js'
import { craftPosition, toUT } from './trajectory.js'
import { norm, sub, unit } from './vec.js'

// 실험실의 설계를 시뮬레이터에서 쏘아 올리고, 시간 흐름과 카메라를 맞춘다.

const COUNTDOWN_SECONDS = 6

const arrivalView = { from: 'sun', elevationDeg: 25, distanceFactor: 4 }

/**
 * 그 시각의 우주선을 보기 좋은 시점.
 * 천체 가까이에서는 천체에 가리지 않도록 바깥쪽 옆에서, 되도록 햇빛이 드는 쪽에서 본다.
 */
function shipView(plan, jdTT, distanceFactor = 3.6) {
  const { scaleMode } = useSimStore.getState()
  const { position, anchor } = shipScenePosition(plan, craftPosition(plan, jdTT), scaleMode)
  if (!anchor) return arrivalView
  const up = unit(sub(position, anchor))
  const toSun = unit({ x: -position.x, y: -position.y, z: -position.z })
  const along = up.x * toSun.x + up.y * toSun.y + up.z * toSun.z
  let side = { x: toSun.x - up.x * along, y: toSun.y - up.y * along, z: toSun.z - up.z * along }
  side = norm(side) > 0.05 ? unit(side) : unit({ x: up.y, y: -up.x, z: 0.1 })
  return { direction: [side.x + up.x * 0.45, side.y + up.y * 0.45, side.z + up.z * 0.45], distanceFactor }
}

/** 설계를 평가해 발사한다. 발사할 수 없는 설계면 null */
export function launchShip(design) {
  const { missions, addMission } = useLabStore.getState()
  const result = evaluate(design, engineExperience(missions))
  if (!result.plan || !result.rocket) return null
  const seed = (Date.now() ^ (Math.random() * 2 ** 32)) >>> 0
  const { lengths, fairingLength, length, liftoffMass, liftoffTwr } = result.rocket
  const mission = {
    id: `${SHIP_PREFIX}${Date.now().toString(36)}`,
    design: structuredClone({ ...design, name: design.name.trim() || `이름 없는 ${missions.length + 1}호` }),
    plan: result.plan,
    outcome: rollOutcome(result, seed),
    probability: result.probability,
    stats: { rocket: { lengths, fairingLength, length, liftoffMass, liftoffTwr }, craftMass: result.craft.wet },
    revealed: false,
  }
  addMission(mission)
  watchLaunch(mission)
  return mission
}

/** 발사 직전으로 가서 발사 장면을 본다 */
export function watchLaunch(mission) {
  const state = useSimStore.getState()
  state.closeDialog()
  state.clearSelection()
  if (state.tour) state.endTour()
  useLabStore.setState({ activeId: mission.id, autoPace: true })
  simClock.jumpTo(toUT(mission.plan.launchJd) - COUNTDOWN_SECONDS / SECONDS_PER_DAY, { pause: false })
  simClock.setRate(1)
  lastPaced = 1
  state.goto(mission.id, { select: false, view: shipView(mission.plan, mission.plan.launchJd) })
}

/** 도착(또는 실패) 순간으로 건너뛴다 */
export function skipToResult(mission) {
  useLabStore.setState({ activeId: mission.id, autoPace: false })
  simClock.jumpTo(toUT(mission.outcome.endJd) + 1 / SECONDS_PER_DAY, { pause: false })
  simClock.setRate(mission.outcome.success && mission.plan.mission === 'orbit' ? paceRate(mission.plan, mission.plan.arriveJd + 1e-5) : 60)
  focusShip(mission)
}

/** 우주선 곁으로 간다. 실패한 우주선이면 사라진 자리로 */
export function focusShip(mission) {
  const { goto } = useSimStore.getState()
  const { success, endJd } = mission.outcome
  goto(mission.id, { select: false, view: shipView(mission.plan, success ? simClock.jdTT : Math.min(simClock.jdTT, endJd)) })
}

/** 출발지와 목적지, 비행 경로 전체가 보이게 물러난다 */
export function showWholePath(mission) {
  const { goto, scaleMode } = useSimStore.getState()
  const { plan } = mission
  const moon = plan.destination === 'moon'
  const state = craftPosition(plan, plan.arriveJd)
  const center = moon ? shipScenePosition(plan, { ...state, helio: state.earth }, scaleMode).position : { x: 0, y: 0, z: 0 }
  const reach = norm(sub(shipScenePosition(plan, state, scaleMode).position, center))
  const size = Math.max(reach, moon ? 0 : sceneDistance(1, scaleMode))
  goto(moon ? 'earth' : 'sun', { select: false, view: { from: 'north', elevationDeg: 60, distance: size * 2.9 } })
}

/** 기록에서 성공한 우주선을 보러 간다 */
export function visitShip(mission) {
  useSimStore.getState().closeDialog()
  if (simClock.jdTT < mission.outcome.endJd) {
    skipToResult(mission)
    return
  }
  useLabStore.getState().setActive(null)
  useSimStore.getState().goto(mission.id, { view: shipView(mission.plan, simClock.jdTT) })
}

/** 실험실을 열고 이 설계를 불러온다. fix가 있으면 그 개선을 적용한다 */
export function rebuild(mission, fix = null) {
  const { setDesign, setTab, setActive } = useLabStore.getState()
  const design = fix ? applyFix(mission.design, fix) : structuredClone(mission.design)
  setDesign(design)
  setTab('build')
  setActive(null)
  simClock.pause()
  useSimStore.getState().openDialog('lab')
}

// ── 자동 시간 조절 (SimulationDriver가 매 프레임 부른다) ────────────────────────

let lastPaced = null
let landingShown = null

export function paceClock() {
  const { autoPace, activeId, missions, setAutoPace } = useLabStore.getState()
  if (!autoPace) {
    lastPaced = null
    return
  }
  const mission = missions.find((m) => m.id === activeId)
  // 사용자가 시간 패널에서 속도를 직접 바꾸면 자동 조절을 그만둔다
  if (!mission || simClock.live || (lastPaced !== null && Math.abs(simClock.rate - lastPaced) > 1e-9)) {
    setAutoPace(false)
    return
  }
  const finished = simClock.jdTT >= mission.outcome.endJd
  // 착륙이 시작되면 낙하산까지 한눈에 보이는 자리로 카메라를 옮긴다
  const { plan } = mission
  const left = (plan.arriveJd - simClock.jdTT) * SECONDS_PER_DAY
  if (left > 4000) landingShown = null
  else if (plan.mission === 'land' && left > 0 && landingShown !== mission.id) {
    landingShown = mission.id
    useSimStore.getState().goto(mission.id, { select: false, view: shipView(plan, plan.arriveJd, 5.6) })
  }
  simClock.rate = finished && !mission.outcome.success ? 1 : paceRate(mission.plan, simClock.jdTT)
  lastPaced = simClock.rate
  if (finished) setAutoPace(false)
}
