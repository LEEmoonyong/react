import { launchOpportunities } from './launchWindows.js'
import { autoDesign, DEFAULT_DESIGN, evaluate, seededRandom } from './mission.js'
import { CRAFT_ENGINES, DESTINATIONS, ENGINES, HEAT_SHIELDS, LANDINGS, LAUNCH_SITES, MATERIALS, POWERS, SHIELDS } from './parts.js'
import { planFlight } from './trajectory.js'
import { DIAMETER_LIMITS, STAGE_LIMITS } from './vehicle.js'

// 추천 설계도: 임무에 맞는 설계를 하나 구한 뒤, 항목을 하나씩 바꿔 보며
// 성공 확률이 높게 유지되는 범위를 실제로 계산한다. 하나씩은 괜찮아도 여럿이 함께 끝값이면 실패할 수 있으므로,
// 가장 불리한 조합과 아무렇게나 섞은 설계도 잘 되도록 범위를 다시 좁힌다.

/** 가장 좋은 확률에서 이만큼까지 떨어지는 것은 "높다"고 본다 */
const TOLERANCE = 0.05
/** 조금 바꿔도 괜찮도록 로켓에 남기는 속도 여유 (자동 맞춤의 기본은 3%) */
const MARGIN = 0.06
/** 섞어 본 설계의 확률이 이만큼까지 떨어져도 괜찮고, 그런 설계가 이 비율을 넘어야 한다 */
const MIXED_TOLERANCE = 0.12
const MIXED_SHARE = 0.95
const MIXED_TRIES = 60
/** 가장 나은 설계도 이보다 낮으면 추천하지 않는다 */
const WORTHWHILE = 0.5

export const BLUEPRINT_PAYLOAD = 500
export const PAYLOAD_RANGE = [50, 5000]

/** ok(value)에서 시작해 limit 쪽으로 ok가 유지되는 끝값 (이분 탐색) */
function edge(ok, value, limit) {
  if (ok(limit)) return limit
  let good = value
  let bad = limit
  for (let i = 0; i < 12; i++) {
    const middle = (good + bad) / 2
    if (ok(middle)) good = middle
    else bad = middle
  }
  return good
}

/** step씩 옮기며 ok가 끊기지 않는 끝값 (발사일처럼 들쭉날쭉한 값이나 개수에 쓴다) */
function walk(ok, value, limit, step) {
  const sign = Math.sign(limit - value)
  if (sign === 0) return value
  let last = value
  for (let next = value + sign * step; sign * (limit - next) >= -1e-9; next += sign * step) {
    const rounded = Number(next.toFixed(3))
    if (!ok(rounded)) break
    last = rounded
  }
  return last
}

/** 범위 안쪽으로 보기 좋게 반올림한다 */
function tidy(min, value, max) {
  const unit = 10 ** (Math.floor(Math.log10(Math.max(value, 1e-6))) - 1) / 2
  const low = Number((Math.ceil(min / unit - 1e-9) * unit).toPrecision(4))
  const high = Number((Math.floor(max / unit + 1e-9) * unit).toPrecision(4))
  return [Math.min(low, value), Math.max(high, value)]
}

const cache = new Map()

/**
 * @returns {{design, probability, rows, liftoffMass} | null} 방법이 없으면 null.
 * rows: { step, id, name, kind: 'range', value, min, max, atMin, atMax, unit } 또는
 *       { step, id, name, kind: 'options', value, ids, names }
 * id는 설계의 항목 이름이고, 단의 항목은 'stage0.prop' 꼴이다.
 */
export function makeBlueprint(destinationId, mission, payload, startDay) {
  const key = [destinationId, mission, payload, startDay].join('|')
  if (!cache.has(key)) {
    if (cache.size > 30) cache.clear()
    cache.set(key, compute(destinationId, mission, payload, startDay))
  }
  return cache.get(key)
}

/** 보낼 만한 설계를 찾는다. 여유를 넉넉히 두고 안 되면 기본 여유로 다시 찾는다 */
function findDesign(destination, mission, payload, startDay, margins = [MARGIN, undefined]) {
  const goal = { ...DEFAULT_DESIGN, destination, mission, payload }
  for (const margin of margins) {
    const found = autoDesign(goal, startDay, margin)
    if (found && evaluate(found).probability >= WORTHWHILE) return found
  }
  return null
}

/** 로켓을 아무리 키워도 이보다 무거우면 보낼 수 없는 탑재량 (50 kg 단위). 몇 초 걸리므로 화면에서는 worker로 부른다 */
export function maxPayload(destination, mission, startDay) {
  const step = 50
  const ok = (payload) => findDesign(destination, mission, payload, startDay, [undefined]) !== null
  let good = PAYLOAD_RANGE[0]
  let bad = PAYLOAD_RANGE[1]
  if (ok(bad)) return bad
  while (bad - good > step) {
    const middle = Math.round((good + bad) / 2 / step) * step
    if (ok(middle)) good = middle
    else bad = middle
  }
  return good
}

function compute(destinationId, mission, payload, startDay) {
  const design = findDesign(destinationId, mission, payload, startDay)
  if (!design) return null
  const destination = DESTINATIONS[destinationId]
  const plan = planFlight(design)
  const { probability, rocket } = evaluate(design, {}, plan)
  const enough = probability - TOLERANCE
  const samePlan = (changes) => evaluate({ ...design, ...changes }, {}, plan).probability >= enough
  const newPlan = (changes) => evaluate({ ...design, ...changes }).probability >= enough
  const rows = []

  const range = (step, id, name, value, [low, high], ok, { unit = '', by = null } = {}) => {
    const find = (limit) => (by ? walk(ok, value, limit, by) : edge(ok, value, limit))
    const min = find(low)
    const max = find(high)
    rows.push({ step, id, name, kind: 'range', value, unit, by, low, high, widest: [min, max] })
  }
  const options = (step, id, name, table, ok = samePlan) => {
    const ids = Object.keys(table).filter((option) => option === design[id] || ok({ [id]: option }))
    ids.sort((a, b) => (b === design[id]) - (a === design[id])) // 추천을 맨 앞에
    rows.push({ step, id, name, kind: 'options', value: design[id], ids, names: ids.map((option) => table[option].name), all: ids.length === Object.keys(table).length })
  }
  const withStage = (index, changes) => ({ stages: design.stages.map((stage, i) => (i === index ? { ...stage, ...changes } : stage)) })

  range('goal', 'payload', '탑재량', design.payload, PAYLOAD_RANGE, (value) => samePlan({ payload: value }), { unit: 'kg' })

  const { days } = launchOpportunities(destinationId, mission, startDay)
  range('launch', 'launchDay', '발사일', design.launchDay, [startDay, Math.max(days.at(-1), design.launchDay)], (value) => newPlan({ launchDay: value }), { by: 1 })
  range('launch', 'tofDays', '비행 기간', design.tofDays, destination.tof, (value) => newPlan({ tofDays: value }), { by: destination.step })
  options('launch', 'site', '발사장', LAUNCH_SITES, newPlan)

  design.stages.forEach((stage, i) => {
    rows.push({ step: 'rocket', id: `stage${i}.engine`, name: `${i + 1}단 엔진`, kind: 'options', value: stage.engine, ids: [stage.engine], names: [ENGINES[stage.engine].name] })
    range('rocket', `stage${i}.count`, `${i + 1}단 엔진 수`, stage.count, [1, STAGE_LIMITS[i].count], (count) => samePlan(withStage(i, { count })), { unit: '개', by: 1 })
    range('rocket', `stage${i}.prop`, `${i + 1}단 추진제`, stage.prop, STAGE_LIMITS[i].prop, (prop) => samePlan(withStage(i, { prop })), { unit: '톤' })
  })
  rows.push({ step: 'rocket', id: 'booster', name: '보조 로켓', kind: 'options', value: 'none', ids: ['none'], names: ['없음'] })
  options('rocket', 'material', '몸체 소재', MATERIALS)
  range('rocket', 'diameter', '로켓 지름', design.diameter, DIAMETER_LIMITS, (diameter) => samePlan({ diameter }), { unit: 'm', by: 0.1 })

  // 이온 엔진은 전력을 1 kW나 더 써서, 다른 전력과 겹치면 실패하므로 함께 권하지 않는다
  options('craft', 'craftEngine', '탐사선 엔진', CRAFT_ENGINES, (change) => change.craftEngine !== 'ion' && samePlan(change))
  range('craft', 'reserve', '예비 연료', design.reserve, [0, 50], (reserve) => samePlan({ reserve }), { unit: '%', by: 1 })
  if (mission === 'land') {
    options('craft', 'landing', '착륙 방식', LANDINGS)
    if (destination.atmosphere) options('craft', 'heatShield', '열 차폐막', HEAT_SHIELDS)
  }
  options('craft', 'power', '전력', POWERS)
  options('craft', 'shield', '방호', SHIELDS)
  rows.push({
    step: 'craft', id: 'redundancy', name: '예비 장비', kind: 'options', value: true,
    ...(samePlan({ redundancy: false }) ? { ids: [true, false], names: ['두 벌씩', '한 벌만'], all: true } : { ids: [true], names: ['두 벌씩'] }),
  })
  narrow(design, probability, rows)
  return { design, probability, rows, liftoffMass: rocket.liftoffMass }
}

/** 설계의 한 항목을 바꾼다 (id는 rows의 id와 같은 꼴) */
function assign(design, id, value) {
  const stage = /^stage(\d)\.(\w+)$/.exec(id)
  if (stage) design.stages[stage[1]][stage[2]] = value
  else design[id] = value
}

/** 추천 값을 가운데 두고 범위를 share만큼 줄인다 */
function setShare(row, share) {
  const { value, by, low, high, widest } = row
  let min = value - (value - widest[0]) * share
  let max = value + (widest[1] - value) * share
  if (row.id === 'payload') min = widest[0] // 가벼운 쪽은 문제가 되지 않는다
  if (by) {
    min = Number((value - Math.floor((value - min) / by + 1e-6) * by).toFixed(3))
    max = Number((value + Math.floor((max - value) / by + 1e-6) * by).toFixed(3))
  } else [min, max] = tidy(min, value, max)
  Object.assign(row, { min, max, atMin: min <= low, atMax: max >= high })
}

const SHARES = [1, 0.75, 0.55, 0.4, 0.3, 0.22, 0.15, 0.1, 0.05, 0]

/**
 * 범위 안의 가장 불리한 조합들. 고른 값이 모두 ✓인데 뜨지도 못하는 일이 없도록 꼭 통과해야 한다.
 * 무거운데 엔진이 적을 때, 연료가 적은데 짐이 무거울 때, 좁은 바닥에 엔진이 많을 때.
 */
const CORNERS = [
  (id) => (id === 'stage0.count' ? 'min' : 'max'),
  (id) => (id.endsWith('.prop') ? 'min' : 'max'),
  (id) => (id === 'diameter' || id === 'payload' || id === 'reserve' ? 'min' : 'max'),
  (id) => (id === 'diameter' || id.endsWith('.count') ? 'min' : 'max'),
  (id) => (id === 'stage0.prop' || id.endsWith('.count') ? 'min' : 'max'),
  () => 'min',
]

/** 하나씩은 괜찮아도 무거운 선택지가 모두 겹치면 실패하므로, 가장 불리한 선택지부터 추천에서 뺀다 */
function dropHeavyOptions(design, rows, enough) {
  const choices = rows
    .filter((row) => row.kind === 'options')
    .map((row) => ({
      row,
      // 속도 여유가 큰(가벼운) 순서. 추천 값은 빼지 않는다
      ranked: row.ids
        .filter((id) => id !== row.value)
        .map((id) => {
          const trial = structuredClone(design)
          assign(trial, row.id, id)
          const { rocket } = evaluate(trial)
          return { id, margin: rocket?.margin ?? -Infinity }
        })
        .sort((a, b) => b.margin - a.margin),
    }))
  for (;;) {
    const open = choices.filter(({ ranked }) => ranked.length)
    const trial = structuredClone(design)
    for (const { row, ranked } of open) assign(trial, row.id, ranked.at(-1).id)
    if (!open.length || enough(trial)) break
    open.sort((a, b) => a.ranked.at(-1).margin - b.ranked.at(-1).margin)[0].ranked.pop()
  }
  for (const { row, ranked } of choices) {
    const kept = row.ids.map((id, i) => [id, row.names[i]]).filter(([id]) => id === row.value || ranked.some((option) => option.id === id))
    row.all = row.all && kept.length === row.ids.length
    row.ids = kept.map(([id]) => id)
    row.names = kept.map(([, name]) => name)
  }
}

/** 불리한 조합이 모두, 아무렇게나 섞은 설계가 거의 다 성공할 때까지 범위를 좁힌다 */
function narrow(design, probability, rows) {
  const enough = (trial) => evaluate(trial).probability >= probability - MIXED_TOLERANCE
  const ranges = rows.filter((row) => row.kind === 'range')
  const craft = ranges.filter((row) => row.step !== 'launch')
  const cornersPass = () =>
    CORNERS.every((side) => {
      const trial = structuredClone(design)
      for (const row of craft) assign(trial, row.id, row[side(row.id)])
      return enough(trial)
    })
  const mixedPass = () => {
    const random = seededRandom(7)
    let good = 0
    for (let i = 0; i < MIXED_TRIES; i++) {
      const trial = structuredClone(design)
      for (const row of rows) {
        if (row.kind === 'options') assign(trial, row.id, row.ids[Math.floor(random() * row.ids.length)])
        else {
          const value = row.min + random() * (row.max - row.min)
          assign(trial, row.id, row.by ? row.min + Math.round((value - row.min) / row.by) * row.by : value)
        }
      }
      if (enough(trial)) good += 1
    }
    return good >= MIXED_TRIES * MIXED_SHARE
  }

  dropHeavyOptions(design, rows, enough)
  const craftShare = SHARES.find((share) => {
    for (const row of craft) setShare(row, share)
    return cornersPass()
  }) ?? 0
  for (const share of SHARES) {
    for (const row of ranges) setShare(row, row.step === 'launch' ? share : Math.min(share, craftShare))
    if (mixedPass()) return
  }
}

/** 설계에서 추천 항목에 해당하는 값 (고르지 않았으면 null) */
export function chosenValue(design, id) {
  const stage = /^stage(\d)\.(\w+)$/.exec(id)
  return (stage ? design.stages[stage[1]]?.[stage[2]] : design[id]) ?? null
}

/** 지금 고른 값이 추천과 맞는지: 'empty' | 'good' | 'off' */
export function checkRow(design, row) {
  const value = chosenValue(design, row.id)
  if (value === null) return 'empty'
  if (row.kind === 'options') return row.ids.includes(value) ? 'good' : 'off'
  return value >= row.min - 1e-6 && value <= row.max + 1e-6 ? 'good' : 'off'
}
