import { AU_KM, SECONDS_PER_DAY } from '../astro/constants.js'
import { BODIES } from '../data/bodies.js'
import { sceneDistance, sceneMoonOffset, sceneRadius, toScene } from '../sim/scale.js'
import { onStage, useLabStore } from './labStore.js'
import { shipSceneSize } from './shipSize.js'
import { flightState } from './stagecraft.js'
import { ASCENT_SECONDS, craftPosition } from './trajectory.js'
import { add, dot, norm, scale, smoothstep, sub, unit } from './vec.js'

// 발사한 우주선의 씬 위치.
// 교육용 스케일은 행성을 크게 그리므로 천체 가까이에서는 "천체 반지름의 몇 배"를 기준으로 거리를 다시 잡는다.
// 위성을 놓는 방식(sceneMoonOffset)과 같은 제곱근 압축이라, 땅에서는 정확히 표면에 닿고 달 궤도와도 맞는다.

const toAU = (v) => scale(v, 1 / AU_KM)
const flip = (v) => ({ x: v.x, y: v.z, z: -v.y }) // 황도 → 씬 축

/** 천체 중심에서 d km 떨어진 점의 씬 거리. cap은 제곱근 압축을 멈추는 거리(반지름의 제곱근 배수) */
function localDistance(d, radiusKm, unitsPerAU, cap) {
  const radius = sceneRadius(radiusKm, 'educational')
  const near = radius * Math.min(Math.sqrt(Math.max(d / radiusKm, 0)), cap)
  return Math.hypot(near, (unitsPerAU * d) / AU_KM)
}

/**
 * 우주선 모형은 실제보다 수만 배 크게 그리므로, 실제 높이만큼만 올리면 궤도에 가서도 땅에 붙어 보인다.
 * 200 km까지 오르는 동안 모형 길이의 1.3배만큼 더 띄우고, 멀어지면 다시 없앤다.
 */
function modelLift(d, radiusKm, mode) {
  const height = Math.max(d - radiusKm, 0)
  return shipSceneSize(mode) * 1.3 * Math.min(height / 200, 1) ** 0.4 * (1 - smoothstep(1.3, 7, d / radiusKm))
}

const sceneOf = (km, mode) => toScene(toAU(km), mode, {})

/**
 * @param state craftPosition의 결과
 * @returns {{position, anchor}} anchor는 지금 기준으로 삼는 천체의 씬 위치 (순항 중이면 null)
 */
export function shipScenePosition(plan, state, mode) {
  const { helio, earth, target } = state
  const toEarth = sub(helio, earth)
  const toTarget = sub(helio, target)
  const dEarth = norm(toEarth)
  const dTarget = norm(toTarget)
  const targetRadius = BODIES[plan.destination].radiusKm
  const nearTarget = dTarget < dEarth
  const landing = plan.mission === 'land'
  const lift = nearTarget
    ? scale(flip(unit(toTarget)), landing ? modelLift(dTarget, targetRadius, mode) : 0)
    : scale(flip(unit(toEarth)), modelLift(dEarth, BODIES.earth.radiusKm, mode))

  if (mode === 'real') {
    const anchor = nearTarget ? (dTarget < targetRadius * 100 ? target : null) : dEarth < 6e5 ? earth : null
    return { position: add(sceneOf(helio, mode), lift), anchor: anchor && sceneOf(anchor, mode) }
  }

  const earthScene = sceneOf(earth, mode)
  if (plan.destination === 'moon') {
    // 달 여행은 지구 둘레에서 벌어지므로 지구 기준 압축만 쓴다
    const offset = sceneMoonOffset(toAU(toEarth), BODIES.earth.radiusKm, mode, {})
    const outer = add(add(earthScene, offset), lift, nearTarget ? 0 : 1)
    const w = smoothstep(1.2e4, 5e4, dTarget)
    if (w >= 1) return { position: outer, anchor: earthScene }
    const moonScene = add(earthScene, sceneMoonOffset(toAU(sub(target, earth)), BODIES.earth.radiusKm, mode, {}))
    const inner = add(moonScene, flip(unit(toTarget)), sceneRadius(targetRadius, mode) * Math.min(Math.sqrt(dTarget / targetRadius), 2.6) + (nearTarget ? norm(lift) : 0))
    return { position: add(scale(inner, 1 - w), outer, w), anchor: moonScene }
  }

  const plain = sceneOf(helio, mode)
  const near = (body, d, offset, radiusKm, cap) => {
    const sun = norm(body) / AU_KM
    const center = sceneOf(body, mode)
    return { center, point: add(center, flip(unit(offset)), localDistance(d, radiusKm, sceneDistance(sun, mode) / sun, cap)) }
  }
  const wEarth = 1 - smoothstep(0.08 * AU_KM, 0.22 * AU_KM, dEarth)
  if (wEarth > 0 && !nearTarget) {
    const { center, point } = near(earth, dEarth, toEarth, BODIES.earth.radiusKm, 8)
    return { position: add(add(scale(point, wEarth), plain, 1 - wEarth), lift), anchor: dEarth < 6e5 ? center : null }
  }
  const wTarget = 1 - smoothstep(0.08 * AU_KM, 0.22 * AU_KM, dTarget)
  if (wTarget > 0) {
    const { center, point } = near(target, dTarget, toTarget, targetRadius, 4)
    return { position: add(add(scale(point, wTarget), plain, 1 - wTarget), lift), anchor: dTarget < targetRadius * 100 ? center : null }
  }
  return { position: plain, anchor: null }
}

/** 임무의 실제 위치. 추력이 모자란 로켓은 터질 때까지 발사대를 떠나지 못한다 */
export function missionPosition({ plan, outcome }, jdTT) {
  const now = craftPosition(plan, jdTT)
  if (outcome.success || outcome.risk.id !== 'thrust' || jdTT <= plan.launchJd) return now
  const pad = craftPosition(plan, plan.launchJd)
  return { ...now, helio: add(now.earth, sub(pad.helio, pad.earth)) }
}

/** 임무가 끝난 뒤 마지막 모습(성공한 우주선, 실패한 자리까지의 경로)을 보여 주는 실제 시간 */
export const LINGER_SECONDS = 8

/** 우주선이 화면에 있는 동안인지: 발사 10초 전부터 임무가 끝날 때까지. 성공하면 끝난 뒤 잠깐(lingering) 더 머문다 */
export function shipVisible(mission, jdTT, lingering = false) {
  if (jdTT < mission.plan.launchJd - 10 / SECONDS_PER_DAY) return false
  return jdTT < mission.outcome.endJd || (mission.outcome.success && lingering)
}

/**
 * 임무 id → 끝난 뒤 더 머문 실제 시간(초). 끝나기 전이면 0.
 * 기록이 없는 채로 끝난 뒤의 시각을 만나면(새로고침 등) 이미 사라진 것으로 본다.
 */
const lingered = new Map()

function linger(mission, jdTT, seconds) {
  const before = lingered.get(mission.id) ?? LINGER_SECONDS
  const now = jdTT < mission.outcome.endJd ? 0 : Math.min(before + seconds, LINGER_SECONDS)
  lingered.set(mission.id, now)
  return now < LINGER_SECONDS
}

/**
 * 프레임마다 SimulationDriver가 채우는 우주선 상태 (임무 id → 상태).
 * up은 모형의 앞쪽(머리) 방향, burning은 불꽃을 그릴지.
 */
export const shipStates = new Map()

const anchored = ({ position, anchor }) => (anchor ? sub(position, anchor) : position)

function shipState(mission, jdTT, mode, present) {
  const { plan } = mission
  const visible = shipVisible(mission, jdTT, present)
  const jd = visible ? jdTT : Math.min(jdTT, mission.outcome.endJd)
  const now = missionPosition(mission, jd)
  const here = shipScenePosition(plan, now, mode)
  const since = (jdTT - plan.launchJd) * SECONDS_PER_DAY
  const toArrival = (plan.arriveJd - jdTT) * SECONDS_PER_DAY
  let up
  if (now.phase === 'ready' || now.phase === 'landed' || since < 8 || (!mission.outcome.success && mission.outcome.risk.id === 'thrust')) up = unit(anchored(here))
  else {
    const step = now.phase === 'ascent' ? 1 : now.phase === 'parking' ? 20 : 120
    const next = shipScenePosition(plan, craftPosition(plan, jd + step / SECONDS_PER_DAY), mode)
    const sameAnchor = Boolean(next.anchor) === Boolean(here.anchor)
    up = unit(sameAnchor ? sub(anchored(next), anchored(here)) : sub(next.position, here.position))
    if (!(norm(up) > 0.5)) up = { x: 0, y: 1, z: 0 }
    if (toArrival > 0 && toArrival < 420 && plan.mission === 'land') {
      // 내려갈 때는 엔진을 앞으로 향하고, 땅에 가까워지면 똑바로 선다
      const radial = unit(anchored(here))
      const w = 1 - smoothstep(170, 420, toArrival)
      up = unit(add(scale(up, w - 1), radial, w + 0.01))
      if (!Number.isFinite(up.x) || dot(up, up) < 0.5) up = radial
    }
  }
  return {
    id: mission.id,
    visible,
    /** 경로까지 포함해 아직 화면에 남아 있는지 */
    present,
    anchor: here.anchor,
    phase: now.phase,
    position: here.position,
    up,
    ...flightState(mission, jdTT),
    // 발사대에서는 불꽃이 땅에 가리므로 바닥에 밝은 빛을 따로 그린다
    blast: since >= -2 && since < 40 ? Math.min((since + 2) / 2, 1, (40 - since) / 15) : 0,
  }
}

/**
 * 씬에 있는 임무의 상태를 새로 계산하고, 결과가 드러날 때가 된 임무를 알린다.
 * @param seconds 지난 프레임부터 흐른 실제 시간. 시간이 멈춰 있으면 0 (멈춘 동안에는 사라지지 않는다)
 */
export function updateShips(jdTT, mode, seconds = 0) {
  const { missions, reveal } = useLabStore.getState()
  for (const id of shipStates.keys()) if (!missions.some((m) => m.id === id)) shipStates.delete(id)
  for (const mission of missions) {
    if (!mission.revealed && jdTT >= mission.outcome.endJd) reveal(mission.id)
    const lab = useLabStore.getState()
    if (!onStage(mission, lab)) {
      shipStates.delete(mission.id)
      lingered.delete(mission.id)
      continue
    }
    const present = linger(mission, jdTT, seconds)
    shipStates.set(mission.id, shipState(mission, jdTT, mode, present))
    if (!present && lab.leavingId === mission.id) useLabStore.setState({ leavingId: null })
  }
}

// ── 자동 시간 조절 ───────────────────────────────────────────────────────

/** 단계마다 보기 좋은 시간 빠르기 (실제 1초에 흐르는 시뮬레이션 초) */
export function paceRate(plan, jdTT) {
  const since = (jdTT - plan.launchJd) * SECONDS_PER_DAY
  if (since < 4) return 1
  if (since < ASCENT_SECONDS) return Math.min(1 + (since - 4) * 0.9, 24)
  const parking = (plan.injectJd - plan.launchJd) * SECONDS_PER_DAY - ASCENT_SECONDS
  if (jdTT < plan.injectJd) return Math.max(parking / 8, 40)
  const cruise = (plan.arriveJd - plan.injectJd) * SECONDS_PER_DAY
  const gone = (jdTT - plan.injectJd) * SECONDS_PER_DAY
  const left = (plan.arriveJd - jdTT) * SECONDS_PER_DAY
  // 착륙은 낙하산이 펴지는 때부터 천천히 본다
  if (plan.mission === 'land' && left < 2000) return left > 0 ? Math.max((left - 130) / 2, 14) : 20
  if (left > 0) return Math.min(cruise / 24, (gone + 900) / 1.8, Math.max((left - 250) / 1.5, 60))
  if (plan.mission === 'orbit') return Math.max((plan.orbitPeriodDays * SECONDS_PER_DAY) / 14, 60)
  return 3600
}
