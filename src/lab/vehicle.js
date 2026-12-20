import {
  BOOSTERS,
  CRAFT_ENGINES,
  DESTINATIONS,
  EARTH,
  ENGINES,
  FUELS,
  HEAT_SHIELDS,
  LANDINGS,
  MATERIALS,
  POWERS,
  SHIELDS,
} from './parts.js'
import { clamp } from './vec.js'

// 로켓과 탐사선의 무게·속도 변화·추력 계산.
// 치올콥스키 로켓 방정식 Δv = Isp·g₀·ln(m₀/m₁)을 위쪽 단부터 차례로 적용한다.

const G0 = 9.80665e-3 // km/s²
const DEG = Math.PI / 180

/** 조절할 수 있는 범위 (1단·2단·3단) */
export const STAGE_LIMITS = [
  { prop: [10, 4500], count: 35 },
  { prop: [2, 1500], count: 9 },
  { prop: [1, 250], count: 6 },
]
export const DIAMETER_LIMITS = [1.5, 14]

// ── 탐사선 ─────────────────────────────────────────────────────────────

/** 낙하산을 편 뒤의 낙하 속도(m/s). 낙하산 넓이 300 m², 항력 계수 0.6 */
const terminalSpeed = (destination, mass) =>
  destination.atmosphere ? Math.sqrt((2 * mass * destination.gravity) / (destination.atmosphere.density * 0.6 * 300)) : Infinity

/** 도착할 때 필요한 속도 변화(km/s)와 그 까닭 */
function arrivalNeed(design, plan, entryMass) {
  const destination = DESTINATIONS[design.destination]
  const course = 0.06 // 가는 길의 궤도 수정
  if (design.mission === 'flyby') return course
  if (design.mission === 'orbit') {
    // 이온 엔진은 순간적으로 속도를 줄일 수 없어, 오는 동안 초과 속도를 모두 없애고 나선으로 내려간다
    if (design.craftEngine === 'ion') {
      return course + plan.vInfinityArrival + Math.sqrt(destination.gm / (destination.apoapsis * destination.radius))
    }
    return course + plan.captureDv
  }
  const landing = LANDINGS[design.landing]
  if (landing.chute && destination.atmosphere) {
    return course + (landing.retro ? (terminalSpeed(destination, entryMass) * 1.4 + 60) / 1000 : 0)
  }
  // 낙하산을 쓸 수 없으면 도착 속도를 엔진만으로 모두 줄여야 한다
  return course + (landing.retro ? plan.arrivalSpeed * 1.05 + 0.1 : 0)
}

/** 대기 진입 때 열 차폐막이 받는 최대 열(W/cm²): 서튼–그레이브스 식 + 앨런–에거스의 최대 가열 조건 */
export function entryHeat(destination, speedKmS) {
  if (!destination.atmosphere) return 0
  const { scaleHeight, k } = destination.atmosphere
  const density = (120 * Math.sin(12 * DEG)) / (3 * scaleHeight * 1000)
  return (k * Math.sqrt(density) * (0.846 * speedKmS * 1000) ** 3) / 1e4
}

/** 탐사선이 쓰는 전력(W) */
export const powerNeed = (design) => 150 + 0.12 * design.payload + (design.craftEngine === 'ion' ? 1000 : 0)

/** 탐사선 무게와 성능 */
export function craftStats(design, plan) {
  const destination = DESTINATIONS[design.destination]
  const engine = CRAFT_ENGINES[design.craftEngine]
  const power = POWERS[design.power]
  const landing = design.mission === 'land' ? LANDINGS[design.landing] : null
  const usesChute = Boolean(landing?.chute && destination.atmosphere)
  const heatShield = design.mission === 'land' && destination.atmosphere ? HEAT_SHIELDS[design.heatShield] : HEAT_SHIELDS.none

  const base = design.payload * (1 + 0.3 * MATERIALS[design.material].mass) + 70 + power.mass + engine.mass
  const fraction =
    1 + SHIELDS[design.shield].fraction + (design.redundancy ? 0.12 : 0) + heatShield.fraction + (landing?.mass ?? 0)

  let dry = base * fraction
  let propellant = 0
  let need = 0
  // 연료가 늘면 탱크와 착륙 엔진도 무거워지므로 값이 멈출 때까지 되풀이한다
  for (let i = 0; i < 60; i++) {
    need = arrivalNeed(design, plan, dry + propellant)
    const budget = need * (1 + design.reserve / 100)
    const wet = dry * Math.exp(Math.min(budget / (engine.isp * G0), 12))
    propellant = wet - dry
    const touchdownEngines = landing?.retro ? (wet * destination.gravity * 2) / (60 * 9.8) : 0
    const next = base * fraction + propellant * engine.tank + touchdownEngines
    if (!(next < 1e7)) return { feasible: false, dry: Infinity, wet: Infinity, propellant: Infinity, need, heat: 0 }
    if (Math.abs(next - dry) < 0.01) break
    dry = next
  }
  const wet = dry + propellant
  const distance = design.destination === 'moon' ? 1 : destination.sunAU
  const entryMass = usesChute ? wet : dry
  const terminal = terminalSpeed(destination, entryMass)
  return {
    feasible: true,
    dry,
    wet,
    propellant,
    need,
    budget: need * (1 + design.reserve / 100),
    powerNeed: powerNeed(design),
    powerHave: power.fixed ?? (power.solar * 0.8) / distance ** 2,
    heat: design.mission === 'land' ? entryHeat(destination, plan.arrivalSpeed) : 0,
    heatLimit: heatShield.limit,
    touchdown: !landing
      ? 0
      : landing.retro
        ? 2
        : usesChute
          ? Math.max(terminal - (landing.brake ?? 0), 1)
          : plan.arrivalSpeed * 1000,
    burnDays: engine.thrustN ? ((dry + propellant / 2) * need * 1000) / engine.thrustN / 86_400 : 0,
  }
}

// ── 로켓 ──────────────────────────────────────────────────────────────

const meanIsp = (engine, first) => (first && engine.ispSL ? engine.ispSL + 0.8 * (engine.ispVac - engine.ispSL) : engine.ispVac)
const fairingMass = (diameter) => 110 * diameter ** 2

/** 단의 실제 지름(m). 추진제가 적은 윗단은 로켓보다 가늘다 (탱크 길이가 지름의 2배가 되는 굵기까지) */
export function stageDiameter(stage, design) {
  const { density } = FUELS[ENGINES[stage.engine].fuel]
  return Math.min(design.diameter, Math.max(Math.cbrt((2 * stage.prop) / (Math.PI * density)), ENGINES[stage.engine].diameter))
}

/** 단 하나의 빈 무게(kg): 탱크 + 엔진 + 배관·연결부 */
function stageDry(stage, design) {
  const engine = ENGINES[stage.engine]
  return (
    stage.prop * 1000 * FUELS[engine.fuel].tank * MATERIALS[design.material].mass + stage.count * engine.mass + 22 * stageDiameter(stage, design) ** 2
  )
}

/** 둥근 바닥에 엔진이 몇 개나 들어가는지 (채움 비율 0.72) */
export const engineRoom = (engineId, diameter) => Math.max(diameter >= ENGINES[engineId].diameter ? 1 : 0, Math.floor((0.72 * diameter ** 2) / ENGINES[engineId].diameter ** 2))

/** 궤도에 오르는 데 필요한 속도 변화(km/s)와 그 구성 */
export function orbitNeed(design, inclination, liftoffTwr, upperTwr) {
  const orbital = Math.sqrt(EARTH.gm / EARTH.parkingRadius)
  const gravity = 1.35 * (1.35 / clamp(liftoffTwr, 0.8, 4)) ** 0.7 + Math.max(0, 0.7 - upperTwr) * 0.9
  const drag = 0.13 + 0.1 * Math.max(0, liftoffTwr - 1.8)
  const rotation = 0.465 * Math.cos(inclination * DEG)
  return { orbital, gravity, drag, rotation, total: orbital + gravity + drag - rotation }
}

/** 로켓 전체의 무게·추력·속도 변화 */
export function rocketStats(design, craftWet, plan) {
  const payload = craftWet * 1.04 // 탐사선과 로켓을 잇는 어댑터
  const stages = []
  let above = payload
  for (let i = design.stages.length - 1; i >= 1; i--) {
    const stage = design.stages[i]
    const engine = ENGINES[stage.engine]
    const propellant = stage.prop * 1000
    const dry = stageDry(stage, design)
    const start = above + dry + propellant
    stages[i] = {
      dry,
      start,
      dv: engine.ispVac * G0 * Math.log(start / (start - propellant)),
      twr: (stage.count * engine.thrustVac) / (start * 9.80665e-3),
      burnSeconds: (propellant * engine.ispVac * 9.80665) / (stage.count * engine.thrustVac * 1000),
    }
    above = start
  }

  const first = design.stages[0]
  const engine = ENGINES[first.engine]
  const booster = BOOSTERS[design.booster]
  const boosters = design.booster === 'none' ? 0 : design.boosterCount
  const propellant = first.prop * 1000
  const dry = stageDry(first, design)
  const core = above + fairingMass(design.diameter) + dry + propellant
  const liftoffMass = core + boosters * ((booster.prop ?? 0) + (booster.dry ?? 0)) * 1000
  const liftoffThrust = first.count * engine.thrustSL + boosters * (booster.thrust ?? 0)
  const isp = meanIsp(engine, true)
  const coreFlow = (first.count * engine.thrustSL * 1000) / (engine.ispSL * 9.80665) // kg/s
  let dv = 0
  let remaining = propellant
  if (boosters) {
    // 보조 로켓과 1단이 함께 타는 동안은 두 추진제의 평균 비추력을 쓴다
    const boosterFlow = (boosters * booster.thrust * 1000) / (booster.isp * 9.80665)
    const burn = (boosters * booster.prop * 1000) / boosterFlow
    const coreBurn = Math.min(coreFlow * burn, propellant)
    const burned = boosters * booster.prop * 1000 + coreBurn
    const meanBoosted = (boosters * booster.prop * 1000 * booster.isp + coreBurn * isp) / burned
    dv += meanBoosted * G0 * Math.log(liftoffMass / (liftoffMass - burned))
    remaining -= coreBurn
  }
  const solo = above + fairingMass(design.diameter) + dry + remaining
  dv += isp * G0 * Math.log(solo / (solo - remaining))
  const liftoffTwr = liftoffThrust / (liftoffMass * 9.80665e-3)
  stages[0] = { dry, start: liftoffMass, dv, twr: liftoffTwr, burnSeconds: propellant / coreFlow }

  const available = stages.reduce((sum, stage) => sum + stage.dv, 0)
  const ascent = orbitNeed(design, plan.inclination, liftoffTwr, stages[1]?.twr ?? 1)
  const lengths = design.stages.map((stage) => {
    const e = ENGINES[stage.engine]
    const area = (Math.PI / 4) * stageDiameter(stage, design) ** 2
    return (stage.prop / FUELS[e.fuel].density / area) * 1.08 + e.diameter * 1.5 + 0.25 * design.diameter
  })
  const fairingLength = design.diameter * 2.2
  return {
    stages,
    liftoffMass,
    liftoffThrust,
    liftoffTwr,
    available,
    ascent,
    need: ascent.total + plan.injectionDv,
    margin: available - ascent.total - plan.injectionDv,
    lengths,
    fairingLength,
    length: lengths.reduce((a, b) => a + b, 0) + fairingLength,
    slenderness: (lengths.reduce((a, b) => a + b, 0) + fairingLength) / design.diameter,
  }
}

/** 미리보기용 로켓의 길이. 모양은 탐사선 무게와 상관없으므로 갈 수 없는 설계도 그릴 수 있다 */
export function rocketShape(design) {
  const { lengths, fairingLength, length } = rocketStats(design, 1000, { inclination: 0, injectionDv: 0 })
  return { lengths, fairingLength, length }
}

// ── 자동 크기 맞춤 ───────────────────────────────────────────────────────

const round3 = (x) => Number(x.toPrecision(3))

/** 한 단이 target만큼 속도를 내도록 추진제와 엔진 수를 정한다. 안 되면 null */
function sizeUpperStage(design, index, above, target, twr) {
  const stage = design.stages[index]
  const engine = ENGINES[stage.engine]
  const limit = STAGE_LIMITS[index]
  const room = Math.min(limit.count, 12)
  const evaluate = (prop) => {
    let count = 1
    let start = 0
    for (let i = 0; i < 4; i++) {
      start = above + stageDry({ ...stage, prop, count }, design) + prop * 1000
      count = clamp(Math.ceil((twr * start * 9.80665e-3) / engine.thrustVac), 1, room)
    }
    start = above + stageDry({ ...stage, prop, count }, design) + prop * 1000
    return { count, start, dv: engine.ispVac * G0 * Math.log(start / (start - prop * 1000)) }
  }
  let lo = limit.prop[0]
  let hi = limit.prop[1]
  if (evaluate(hi).dv < target) return null
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (evaluate(mid).dv < target) lo = mid
    else hi = mid
  }
  return { ...stage, prop: hi, ...evaluate(hi) }
}

/**
 * 고른 엔진·소재·단 수는 그대로 두고, 필요한 속도를 가장 가벼운 로켓으로 내도록 추진제·엔진 수·지름을 맞춘다.
 * @returns 새 설계 (이 엔진들로는 불가능하면 null)
 */
export function autoSize(design, plan, margin = 0.03) {
  const craft = craftStats(design, plan)
  if (!craft.feasible) return null
  const count = design.stages.length
  const splits = []
  if (count === 1) splits.push([])
  if (count === 2) for (let a = 0.35; a <= 0.8; a += 0.03) splits.push([a])
  if (count === 3) for (let a = 0.2; a <= 0.6; a += 0.05) for (let b = 0.1; b <= 0.5; b += 0.05) if (a + b < 0.85) splits.push([a, b])

  let best = null
  // 지름이 무게에, 무게가 지름에 영향을 주므로 지름 후보를 바꿔 가며 푼다
  for (const diameter of [1.8, 2.6, 3.7, 5.2, 7, 8.4, 10, 12, 14]) {
    for (const split of splits) {
      const trial = { ...design, diameter, stages: design.stages.map((stage) => ({ ...stage })) }
      const total = (orbitNeed(trial, plan.inclination, 1.4, 0.8).total + plan.injectionDv) * (1 + margin)
      let above = craft.wet * 1.04
      let used = 0
      let ok = true
      for (let i = count - 1; i >= 1 && ok; i--) {
        const sized = sizeUpperStage(trial, i, above, total * split[i - 1], i === 1 ? 0.75 : 0.45)
        if (!sized || sized.count > engineRoom(sized.engine, diameter)) ok = false
        else {
          above = sized.start
          used += total * split[i - 1]
          trial.stages[i] = { engine: sized.engine, prop: sized.prop, count: sized.count }
        }
      }
      if (!ok || used > total * 0.95) continue
      const solved = sizeFirstStage(trial, craft.wet, plan, margin)
      if (!solved) continue
      const stats = rocketStats(solved, craft.wet, plan)
      if (stats.slenderness > 15 || stats.slenderness < 4) continue
      if (!best || stats.liftoffMass < best.mass) best = { mass: stats.liftoffMass, design: solved }
    }
    if (best && diameter > best.design.diameter * 1.5) break
  }
  if (!best) return null
  // 슬라이더에 맞게 반올림하고, 줄어든 만큼은 1단 추진제로 채운다
  const rounded = {
    ...best.design,
    stages: best.design.stages.map((stage) => ({ engine: stage.engine, count: stage.count, prop: round3(stage.prop) })),
  }
  return rounded
}

function sizeFirstStage(design, craftWet, plan, margin) {
  const [min, max] = STAGE_LIMITS[0].prop
  const engine = ENGINES[design.stages[0].engine]
  const room = Math.min(STAGE_LIMITS[0].count, engineRoom(design.stages[0].engine, design.diameter))
  if (room < 1) return null
  const build = (prop) => {
    let trial = { ...design, stages: [{ ...design.stages[0], prop, count: 1 }, ...design.stages.slice(1)] }
    for (let i = 0; i < 4; i++) {
      const stats = rocketStats(trial, craftWet, plan)
      const missing = 1.42 * stats.liftoffMass * 9.80665e-3 - (stats.liftoffThrust - trial.stages[0].count * engine.thrustSL)
      const count = clamp(Math.ceil(missing / engine.thrustSL), 1, room)
      trial = { ...trial, stages: [{ ...trial.stages[0], count }, ...trial.stages.slice(1)] }
    }
    const stats = rocketStats(trial, craftWet, plan)
    return { trial, ok: stats.available >= stats.need * (1 + margin), twr: stats.liftoffTwr }
  }
  let lo = min
  let hi = max
  if (!build(hi).ok) {
    // 엔진 수가 모자라 추진제만 늘면 오히려 못 오를 수 있으므로 중간 값도 찾아본다
    hi = [0.7, 0.5, 0.35, 0.25, 0.15].map((f) => max * f).find((prop) => build(prop).ok)
    if (!hi) return null
  }
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2
    if (build(mid).ok) hi = mid
    else lo = mid
  }
  const result = build(hi)
  return result.twr >= 1.2 ? result.trial : null
}
