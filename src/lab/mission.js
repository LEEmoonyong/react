import { BOOSTERS, CRAFT_ENGINES, DESTINATIONS, ENGINES, HEAT_SHIELDS, LANDINGS, LAUNCH_SITES, MATERIALS, MISSION_TYPES, POWERS, SHIELDS } from './parts.js'
import { ASCENT_SECONDS, DESCENT_SECONDS, planFlight, toUT } from './trajectory.js'
import { launchOpportunities } from './launchWindows.js'
import { autoSize, craftStats, engineRoom, powerNeed, rocketStats } from './vehicle.js'
import { clamp, normalCdf } from './vec.js'

// 설계 하나를 임무 전체로 평가한다.
// 위험을 발사부터 도착까지 시간 순서대로 늘어놓고, 성공 확률은 "어느 위험도 일어나지 않을 확률"의 곱이다.
// 발사하면 그 순서대로 주사위를 굴려 처음 걸린 위험이 실패 원인이 된다.

export const DEFAULT_DESIGN = {
  name: '',
  destination: 'moon',
  mission: 'orbit',
  site: 'naro',
  launchDay: null,
  tofDays: 4.5,
  payload: 500,
  stages: [
    { engine: 'merlin', count: 9, prop: 400 },
    { engine: 'merlinVac', count: 1, prop: 90 },
  ],
  booster: 'none',
  boosterCount: 0,
  material: 'aluminum',
  diameter: 3.7,
  craftEngine: 'biprop',
  power: 'solarSmall',
  shield: 'whipple',
  redundancy: true,
  reserve: 15,
  heatShield: 'ablator',
  landing: 'propulsive',
  style: {
    body: '#f2f4f7',
    accent: '#e2483d',
    pattern: 'stripe',
    nose: 'ogive',
    fins: 4,
    finShape: 'swept',
    flame: '#ffb347',
    trail: '#6fe3ff',
  },
}

/** 아무것도 고르지 않은 설계. 처음 열거나 초기화하면 여기서 시작한다 (꾸미기만 기본값) */
export const EMPTY_DESIGN = {
  ...DEFAULT_DESIGN,
  destination: null,
  mission: null,
  site: null,
  launchDay: null,
  tofDays: null,
  payload: null,
  stages: [],
  booster: null,
  boosterCount: 0,
  material: null,
  diameter: null,
  craftEngine: null,
  power: null,
  shield: null,
  redundancy: null,
  reserve: null,
  heatShield: null,
  landing: null,
}

/** 발사하기 전에 정해야 하는 것: [단계, 항목, 이름] */
const REQUIRED = [
  ['goal', 'destination', '목적지'],
  ['goal', 'mission', '임무'],
  ['goal', 'payload', '탑재량'],
  ['launch', 'launchDay', '발사일'],
  ['launch', 'tofDays', '비행 기간'],
  ['launch', 'site', '발사장'],
  ['rocket', 'stages', '로켓 단과 엔진'],
  ['rocket', 'booster', '보조 로켓'],
  ['rocket', 'material', '몸체 소재'],
  ['rocket', 'diameter', '로켓 지름'],
  ['craft', 'craftEngine', '탐사선 엔진'],
  ['craft', 'reserve', '예비 연료'],
  ['craft', 'landing', '착륙 방식'],
  ['craft', 'heatShield', '열 차폐막'],
  ['craft', 'power', '전력'],
  ['craft', 'shield', '충돌·방사선 방호'],
  ['craft', 'redundancy', '예비 장비'],
]

/** 아직 고르지 않은 항목. 착륙 방식은 착륙할 때만, 열 차폐막은 공기가 있는 곳에 착륙할 때만 필요하다 */
export function missingParts(design) {
  const landing = design.mission === 'land'
  return REQUIRED.filter(([, key]) => {
    if (key === 'stages') return design.stages.length === 0
    if (key === 'landing' && !landing) return false
    if (key === 'heatShield' && !(landing && DESTINATIONS[design.destination]?.atmosphere)) return false
    return design[key] === null
  }).map(([step, key, name]) => ({ step, key, name }))
}

/** 고르지 않은 항목을 source의 값으로 채운 설계 (미리보기와 어림 계산용) */
export function fillDesign(design, source) {
  const filled = { ...design }
  for (const key of Object.keys(EMPTY_DESIGN)) filled[key] = design[key] ?? source[key]
  if (!design.stages.length) filled.stages = source.stages
  if (design.booster === null) filled.boosterCount = source.boosterCount
  return filled
}

/** 목적지와 임무에 어울리는 착륙 방식 */
export function recommendedLanding(design, entryMass = design.payload * 2.2) {
  if (!DESTINATIONS[design.destination].atmosphere) return 'propulsive'
  if (design.destination === 'venus') return 'chute'
  return entryMass > 1800 ? 'skycrane' : 'chuteRetro'
}

/** 목적지의 햇빛과 탑재량에 맞는 가장 가벼운 전력 */
export function recommendedPower(design) {
  const { sunAU } = DESTINATIONS[design.destination]
  const need = 1.25 * powerNeed(design)
  const enough = (id) => (POWERS[id].fixed ?? (POWERS[id].solar * 0.8) / sunAU ** 2) >= need
  return ['solarSmall', 'rtg', 'solarLarge', 'rtgLarge'].find(enough) ?? 'rtgLarge'
}

const round = Math.round
const percent = (x) => `${round(x * 100)}%`
const km = (x) => x.toFixed(2)

/** 엔진 여러 개 중 허용된 수보다 많이 꺼질 확률 (이항 분포). 7개 이상이면 하나, 20개 이상이면 두 개까지 버틴다 */
export function clusterFailure(p, count) {
  const spare = count >= 20 ? 2 : count >= 7 ? 1 : 0
  let safe = 0
  let combination = 1
  for (let k = 0; k <= spare; k++) {
    safe += combination * p ** k * (1 - p) ** (count - k)
    combination = (combination * (count - k)) / (k + 1)
  }
  return Math.max(1 - safe, 0)
}

/** 같은 엔진을 쏘아 볼수록 고장이 준다 (신뢰도 성장). 최대 절반까지 */
export const experienceFactor = (launches) => Math.max(0.5, 0.9 ** (launches ?? 0))

/** margin이 sigma에 비해 모자랄수록 1에 가까워지는 실패 확률 */
const shortfall = (margin, sigma) => 1 - normalCdf(margin / sigma)

/**
 * 설계를 평가한다.
 * @param design DEFAULT_DESIGN과 같은 모양
 * @param {Record<string, number>} [experience] 엔진 id → 지금까지 쏜 횟수
 * @param [knownPlan] 이미 세운 비행 계획 (같은 조건이면 다시 계산하지 않도록)
 */
export function evaluate(design, experience = {}, knownPlan = undefined) {
  const missing = missingParts(design)
  if (missing.length) return { plan: null, probability: 0, risks: [], missing }
  const plan = knownPlan === undefined ? planFlight(design) : knownPlan
  if (!plan) return { plan: null, probability: 0, risks: [] }
  const destination = DESTINATIONS[design.destination]
  const craft = craftStats(design, plan)
  if (!craft.feasible) return { plan, craft, probability: 0, risks: [], impossible: `탐사선의 ${CRAFT_ENGINES[design.craftEngine].name} 엔진으로는 ${destination.name}에서 멈출 수 없습니다. 초속 ${craft.need.toFixed(1)} km를 줄여야 하는데, 그만큼 연료를 실으면 그 연료의 무게 때문에 연료가 끝없이 더 필요해집니다.` }
  const rocket = rocketStats(design, craft.wet, plan)
  const material = MATERIALS[design.material]
  const shield = SHIELDS[design.shield]
  const years = (plan.arriveJd - plan.launchJd) / 365.25
  const risks = []
  const add = (id, phase, p, title, reason, advice, fix) => {
    const value = clamp(p, 0, 1)
    if (value > 1e-5) risks.push({ id, phase, p: value, title, reason, advice, fix: fix ?? null })
  }

  // ── 발사 ──
  const [first, ...upper] = design.stages
  const firstEngine = ENGINES[first.engine]
  const room = engineRoom(first.engine, design.diameter)
  if (first.count > room) {
    add('fit', 'ascent', 0.9, '엔진 간섭', `지름 ${design.diameter} m 바닥에 ${firstEngine.name} ${first.count}개를 억지로 붙여, 이웃한 불꽃이 서로를 태웠습니다 (알맞은 수 ${room}개).`, '지름을 키우거나 엔진 수를 줄이세요.', 'resize')
  }
  if (rocket.liftoffTwr < 1.2) {
    add('thrust', 'ascent', rocket.liftoffTwr <= 1 ? 1 : shortfall(rocket.liftoffTwr - 1.08, 0.04), '추력 부족', `추력이 무게의 ${rocket.liftoffTwr.toFixed(2)}배뿐이라 ${rocket.liftoffTwr <= 1 ? '발사대를 떠나지 못했습니다' : '너무 느리게 떠오르다 자세를 잃었습니다'}.`, '1단 엔진을 늘리거나 추진제를 줄여 추력 대 무게비를 1.2~1.8로 맞추세요.', 'resize')
  }
  add('engine1', 'ascent', clusterFailure(firstEngine.fail * experienceFactor(experience[first.engine]), first.count), '1단 엔진 결함', `${firstEngine.name} 엔진의 터보펌프가 연소 중에 멈췄습니다.${first.count >= 7 ? ' 여유 엔진까지 함께 꺼졌습니다.' : ` 엔진이 ${first.count}개라 하나만 꺼져도 버틸 수 없었습니다.`}`, first.count >= 7 ? '고장이 적은 엔진으로 바꿔 보세요. 같은 엔진을 여러 번 쏘면 고장률도 내려갑니다.' : '작은 엔진을 7개 이상 묶으면 하나가 꺼져도 계속 날 수 있습니다.', 'reliableFirst')
  if (design.booster !== 'none' && design.boosterCount) {
    const booster = BOOSTERS[design.booster]
    add('booster', 'ascent', 1 - (1 - booster.fail) ** design.boosterCount, '보조 로켓 폭발', `${booster.name} 보조 로켓의 이음매에서 뜨거운 가스가 샜습니다.`, '보조 로켓 수를 줄이거나 빼고 1단을 키워 보세요.', 'noBooster')
  }
  const stress = 1 + 2.5 * Math.max(0, rocket.liftoffTwr - 1.9)
  add('maxq', 'ascent', 0.006 * material.strain * stress, '공기 압력에 동체 파손', `공기 압력이 가장 센 순간(발사 약 70초 뒤)에 ${material.name} 동체가 버티지 못했습니다.`, '더 튼튼한 소재를 쓰거나 추력 대 무게비를 1.8 아래로 낮추세요.', 'strong')
  if (rocket.slenderness > 13) {
    add('bending', 'ascent', shortfall(19 - rocket.slenderness, 1.8), '동체가 휘어 부러짐', `길이가 지름의 ${rocket.slenderness.toFixed(1)}배라 바람에 낚싯대처럼 휘었습니다.`, '지름을 키워 로켓을 짧고 굵게 만드세요. 지름의 15배 아래가 안전합니다.', 'resize')
  }
  if (upper.length) add('separation', 'ascent', 1 - (1 - 0.003) ** upper.length, '단 분리 실패', '다 쓴 단을 떼어 내는 폭발 볼트가 일부만 터졌습니다.', '단 수를 줄이면 분리할 일도 줄어듭니다.', null)
  upper.forEach((stage, i) => {
    const engine = ENGINES[stage.engine]
    add(`engine${i + 2}`, i === 0 ? 'ascent' : 'injection', clusterFailure(engine.fail * experienceFactor(experience[stage.engine]), stage.count), `${i + 2}단 엔진 결함`, `${engine.name} 엔진이 점화되지 않았습니다.`, '고장이 적은 윗단 엔진을 쓰거나 엔진 수를 줄여 보세요.', 'reliableUpper')
  })
  const orbitMargin = rocket.available - rocket.ascent.total
  add('orbit', 'ascent', shortfall(orbitMargin, 0.12), '궤도 속도에 못 미침', `필요한 속도 ${km(rocket.ascent.total)} km/s 중 ${km(rocket.available)} km/s만 내고 연료가 떨어져 다시 지구로 떨어졌습니다.`, '추진제를 늘리거나 탑재량을 줄이세요. 단을 하나 더하는 것도 좋습니다.', 'resize')
  add('injection', 'injection', shortfall(rocket.margin, 0.012 * rocket.need), '지구 탈출 실패', `지구를 떠나는 데 ${km(Math.max(-rocket.margin, 0.02))} km/s가 모자라 지구 궤도에 남았습니다.`, '추진제를 늘리거나, 속도가 덜 드는 발사 기회를 고르세요.', 'resize')

  // ── 가는 길 ──
  const near = Math.min(1, destination.sunAU)
  const belt = destination.sunAU > 2.2 ? 0.02 : 0
  add('impact', 'cruise', (1 - Math.exp(-0.03 * years)) * shield.impact + belt * shield.impact, belt ? '소행성 파편 충돌' : '유성체 충돌', `${belt ? '소행성대를 지나다' : '비행 중에'} 총알보다 10배 빠른 작은 알갱이가 연료 탱크를 뚫었습니다.`, '휘플 방호판이나 강화 방호를 더하세요.', 'shield')
  add('electronics', 'cruise', 1 - Math.exp(-(design.redundancy ? 0.006 : 0.03) * years - 0.003), '컴퓨터 고장', `우주 방사선으로 주 컴퓨터가 멈췄고 ${design.redundancy ? '예비 컴퓨터도 살아나지 못했습니다' : '예비 컴퓨터가 없었습니다'}.`, design.redundancy ? '더 빠른 경로로 비행 기간을 줄여 보세요.' : '예비 장비를 실으세요. 먼 곳일수록 꼭 필요합니다.', 'redundancy')
  const powerRatio = craft.powerHave / craft.powerNeed
  add('power', 'cruise', shortfall(powerRatio - 1, 0.09), '전력 부족', `${destination.name} 부근에서 전력이 필요량의 ${percent(powerRatio)}뿐이라 장비가 얼어붙고 통신이 끊겼습니다.`, destination.sunAU > 5.5 ? '햇빛이 너무 약합니다. 원자력 전지를 쓰세요.' : '더 큰 태양 전지나 원자력 전지를 쓰세요.', 'power')
  if (near < 0.9) {
    add('heat', 'cruise', 0.16 * (1 / near ** 2 - 1) * 0.25 * material.heat, '태양열에 과열', `지구보다 ${(1 / near ** 2).toFixed(1)}배 강한 햇빛에 장비가 과열됐습니다.`, '열에 강한 티타늄이나 스테인리스강을 쓰세요.', 'heatproof')
  }
  if (design.craftEngine === 'ion' && design.mission === 'orbit') {
    const days = plan.arriveJd - plan.injectJd
    add('ionTime', 'cruise', shortfall(0.75 - craft.burnDays / days, 0.06), '감속 시간 부족', `이온 엔진을 ${round(craft.burnDays)}일 켜야 하는데 비행은 ${round(days)}일뿐이라 속도를 다 줄이지 못했습니다.`, '탑재량을 줄이거나 비행 기간을 늘리세요.', 'chemical')
  }

  // ── 도착 ──
  const craftEngine = CRAFT_ENGINES[design.craftEngine]
  if (destination.radiation) {
    add('radiation', 'arrival', destination.radiation * shield.radiation * (design.mission === 'flyby' ? 0.5 : 1), '방사선 피해', `${destination.name}의 강한 방사선대에서 전자 장비가 타 버렸습니다.`, '강화 방호를 쓰거나 스쳐 지나가는 임무로 바꾸세요.', 'heavyShield')
  }
  add('reserve', 'arrival', shortfall(design.reserve, 5), '탐사선 연료 부족', `도착 전 궤도 수정에 연료를 더 써서 ${design.mission === 'flyby' ? '관측 위치를 벗어났습니다' : '속도를 다 줄이지 못하고 지나쳐 버렸습니다'} (예비 연료 ${design.reserve}%).`, '예비 연료를 15% 이상 실으세요.', 'reserve')
  if (design.mission === 'land' && design.craftEngine === 'ion') {
    add('ionLanding', 'arrival', 1, '착륙 추력 없음', '이온 엔진의 힘은 종이 몇 장 무게뿐이라 착륙할 때 떨어지는 탐사선을 세울 수 없었습니다.', '착륙에는 단일 추진제나 이원 추진제 엔진을 쓰세요.', 'chemical')
  } else if (design.mission !== 'flyby' && (design.mission === 'orbit' || LANDINGS[design.landing].retro)) {
    add('craftEngine', 'arrival', craftEngine.fail * (design.redundancy ? 0.6 : 1), '탐사선 엔진 결함', `${craftEngine.name} 엔진의 밸브가 얼어 ${design.mission === 'orbit' ? '궤도에 들어갈 때' : '착륙할 때'} 켜지지 않았습니다.`, '단일 추진제처럼 단순한 엔진을 쓰거나 예비 장비를 실으세요.', 'redundancy')
  }
  if (design.mission === 'land') {
    const landing = LANDINGS[design.landing]
    if (destination.atmosphere) {
      const shieldType = HEAT_SHIELDS[design.heatShield]
      add('entryHeat', 'arrival', shortfall(1 - craft.heat / shieldType.limit, 0.12), '대기 진입 중 타 버림', `초속 ${plan.arrivalSpeed.toFixed(1)} km로 들어가며 ${round(craft.heat)} W/cm²의 열을 받았지만 ${shieldType.name === '없음' ? '열 차폐막이 없었습니다' : `${shieldType.name}은 ${shieldType.limit} W/cm²까지만 버팁니다`}.`, '더 강한 열 차폐막을 쓰세요.', 'heatShield')
    }
    if (landing.chute && !destination.atmosphere) {
      add('noAir', 'arrival', 1, '낙하산이 펴지지 않음', `${destination.name}에는 공기가 없어 낙하산이 아무 소용이 없었습니다. 초속 ${plan.arrivalSpeed.toFixed(1)} km로 부딪혔습니다.`, '공기가 없는 곳에서는 역추진으로 내려야 합니다.', 'landing')
    } else if (design.craftEngine !== 'ion') {
      if (landing.chute) add('parachute', 'arrival', 0.008, '낙하산 찢어짐', '초음속에서 펼친 낙하산이 찢어졌습니다.', '운이 나빴습니다. 같은 설계로 다시 도전해도 좋습니다.', null)
      add('touchdown', 'arrival', shortfall(1 - craft.touchdown / landing.limit, 0.14), '너무 빠른 착지', `초속 ${craft.touchdown.toFixed(0)} m로 땅에 부딪혔습니다. ${landing.name}은 초속 ${landing.limit} m까지 견딥니다.`, '역추진을 더하거나 탑재량을 줄이세요.', 'landing')
      add('terrain', 'arrival', landing.terrain, '바위 위에 착륙', '내려앉은 곳에 큰 바위가 있어 탐사선이 넘어졌습니다.', destination.atmosphere ? '스카이크레인은 내릴 자리를 고를 수 있어 더 안전합니다.' : '운이 나빴습니다. 같은 설계로 다시 도전해도 좋습니다.', destination.atmosphere && design.landing !== 'skycrane' ? 'skycrane' : null)
    }
  }

  const order = ['ascent', 'injection', 'cruise', 'arrival']
  risks.sort((a, b) => order.indexOf(a.phase) - order.indexOf(b.phase))
  const probability = risks.reduce((product, risk) => product * (1 - risk.p), 1)
  return { plan, craft, rocket, risks, probability }
}

/** 재현할 수 있는 난수 (mulberry32) */
export function seededRandom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 상승 중 실패가 일어나는 때 (발사 뒤 초)
const ASCENT_FAIL_SECONDS = { thrust: 12, fit: 20, engine1: 95, booster: 60, maxq: 72, bending: 80, separation: 165, engine2: 190, orbit: 420 }

/**
 * 발사: 위험마다 주사위를 굴려 결과를 정한다.
 * @returns {{success: boolean, endJd: number, risk: object|null}} endJd는 결과가 드러나는 시각(TT)
 */
export function rollOutcome({ plan, risks }, seed) {
  const random = seededRandom(seed)
  for (const risk of risks) {
    const hit = random() < risk.p
    const when = random()
    if (hit) return { success: false, endJd: failureJd(plan, risk, when), risk }
  }
  return { success: true, endJd: plan.arriveJd + 2 / 1440, risk: null }
}

function failureJd(plan, risk, random) {
  const DAY = 86_400
  if (risk.phase === 'ascent') return plan.launchJd + Math.min((ASCENT_FAIL_SECONDS[risk.id] ?? 200) * (0.85 + 0.3 * random), ASCENT_SECONDS) / DAY
  if (risk.phase === 'injection') return plan.injectJd + 30 / DAY
  if (risk.phase === 'cruise') return plan.injectJd + (plan.arriveJd - plan.injectJd) * (0.25 + 0.6 * random)
  if (['entryHeat', 'parachute'].includes(risk.id)) return plan.arriveJd - (risk.id === 'entryHeat' ? 0.6 : 0.25) * (DESCENT_SECONDS / DAY)
  return plan.arriveJd - 2 / DAY
}

/** 실패 원인에 맞는 개선을 설계에 적용한다 */
export function applyFix(design, fix) {
  const next = structuredClone(design)
  if (fix === 'reliableFirst') {
    next.stages[0].engine = 'merlin'
    next.booster = 'none'
    next.boosterCount = 0
  }
  if (fix === 'reliableUpper') for (const stage of next.stages.slice(1)) stage.engine = 'merlinVac'
  if (fix === 'noBooster') Object.assign(next, { booster: 'none', boosterCount: 0 })
  if (fix === 'strong') next.material = design.material === 'titanium' ? 'steel' : 'titanium'
  if (fix === 'heatproof') next.material = 'titanium'
  if (fix === 'shield') next.shield = design.shield === 'none' ? 'whipple' : 'heavy'
  if (fix === 'heavyShield') next.shield = 'heavy'
  if (fix === 'redundancy') next.redundancy = true
  if (fix === 'power') next.power = recommendedPower(design)
  if (fix === 'chemical') next.craftEngine = 'biprop'
  if (fix === 'reserve') next.reserve = Math.max(20, design.reserve)
  if (fix === 'heatShield') next.heatShield = 'ablator'
  if (fix === 'landing') next.landing = recommendedLanding(design)
  if (fix === 'skycrane') next.landing = 'skycrane'
  const plan = planFlight(next)
  // 무엇을 바꾸든 무게가 달라지므로 로켓 크기를 다시 맞춘다
  return (plan && autoSize(next, plan)) ?? next
}

/** 목적지와 임무, 탑재량만 남기고 나머지를 모두 알맞게 고른다 */
export function autoDesign(design, startDay, margin) {
  const destination = DESTINATIONS[design.destination]
  const base = structuredClone(design)
  base.redundancy = true
  base.reserve = 18
  base.material = destination.sunAU < 0.8 ? 'titanium' : 'aluminum'
  base.shield = destination.sunAU > 4 ? 'heavy' : 'whipple'
  base.heatShield = 'ablator'
  base.landing = recommendedLanding(design)
  base.booster = 'none'
  base.boosterCount = 0
  const { options } = launchOpportunities(design.destination, design.mission, startDay)
  const candidates = [
    [['merlin'], ['merlinVac']],
    [['merlin'], ['merlinVac'], ['rl10']],
    [['raptor'], ['raptorVac'], ['rl10']],
    [['raptor'], ['raptorVac'], ['j2']],
    [['f1'], ['j2'], ['j2']],
  ]
  let best = null
  const tries = design.mission === 'orbit' ? ['biprop', 'ion', 'nuclear'] : ['biprop', 'nuclear']
  for (const craftEngine of tries) {
    base.craftEngine = craftEngine
    base.power = recommendedPower(base)
    for (const option of [...options].sort((a, b) => a.cost - b.cost)) {
      const timed = { ...base, launchDay: option.day, tofDays: option.tof }
      const plan = planFlight(timed)
      if (!plan) continue
      for (const engines of candidates) {
        const sized = autoSize({ ...timed, stages: engines.map(([engine]) => ({ engine, count: 1, prop: 10 })) }, plan, margin)
        if (!sized) continue
        const { probability, rocket } = evaluate(sized, {}, plan)
        const mass = rocket.liftoffMass
        // 성공 확률이 비슷하면 훨씬 가벼운 쪽을 고른다
        if (!best || probability > best.probability + 0.01 || (probability > best.probability - 0.015 && mass < best.mass * 0.75)) best = { probability, mass, design: sized }
      }
      if (best && best.probability > 0.6) break
    }
    if (best && best.probability > 0.4) break
  }
  return best?.design ?? null
}

/** 임무 단계와 시각 (비행 안내판의 시간표) */
export function missionTimeline(plan) {
  const DAY = 86_400
  const items = [
    { id: 'launch', label: '발사', jd: plan.launchJd },
    { id: 'orbit', label: '대기 궤도', jd: plan.launchJd + ASCENT_SECONDS / DAY },
    { id: 'inject', label: plan.center === 'sun' ? '지구 탈출' : '달로 출발', jd: plan.injectJd },
  ]
  items.push({ id: 'arrive', label: MISSION_TYPES[plan.mission].name, jd: plan.arriveJd })
  return items
}

export const missionSummary = (design) =>
  `${LAUNCH_SITES[design.site].name} → ${DESTINATIONS[design.destination].name} ${MISSION_TYPES[design.mission].name}`

export const arrivalJdUT = (plan) => toUT(plan.arriveJd)
