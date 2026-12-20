import { describe, expect, it } from 'vitest'
import { GM_SUN_KM3_S2 } from '../../astro/constants.js'
import { calendarToJd } from '../../astro/time.js'
import { launchOpportunities } from '../launchWindows.js'
import { DEFAULT_DESIGN, applyFix, autoDesign, clusterFailure, evaluate, rollOutcome } from '../mission.js'
import { DESTINATIONS, EARTH, MISSION_LIMITS, MISSION_TYPES } from '../parts.js'
import { craftPosition, planFlight } from '../trajectory.js'
import { lambert, propagate } from '../twoBody.js'
import { norm, sub } from '../vec.js'
import { autoSize, rocketShape, rocketStats } from '../vehicle.js'

const DAY = calendarToJd({ year: 2026, month: 12, day: 20 })
const design = (changes) => ({ ...structuredClone(DEFAULT_DESIGN), site: 'kennedy', launchDay: DAY, ...changes })

describe('이체 문제', () => {
  it('람베르트 해를 전파하면 목표 지점에 닿는다 (타원·쌍곡선)', () => {
    const r1 = { x: 1.5e8, y: 0, z: 0 }
    const r2 = { x: -1.2e8, y: 1.9e8, z: 5e6 }
    for (const days of [60, 120, 260]) {
      const { v1, v2 } = lambert(r1, r2, days * 86_400, GM_SUN_KM3_S2, { x: 0, y: 0, z: 1 })
      const end = propagate(r1, v1, days * 86_400, GM_SUN_KM3_S2)
      expect(norm(sub(end.r, r2))).toBeLessThan(10)
      expect(norm(sub(end.v, v2))).toBeLessThan(1e-5)
    }
  })

  it('Curtis 예제 5.2의 속도와 같다', () => {
    const { v1, v2 } = lambert({ x: 5000, y: 10000, z: 2100 }, { x: -14600, y: 2500, z: 7000 }, 3600, 398600, { x: 0, y: 0, z: 1 })
    expect(v1.x).toBeCloseTo(-5.9925, 3)
    expect(v1.y).toBeCloseTo(1.9254, 3)
    expect(v1.z).toBeCloseTo(3.2456, 3)
    expect(v2.x).toBeCloseTo(-3.3125, 3)
  })

  it('타원 궤도는 한 주기 뒤 제자리로 온다', () => {
    const r = { x: 7000, y: 0, z: 0 }
    const v = { x: 0, y: 8.5, z: 1 }
    const a = 1 / (2 / 7000 - (8.5 ** 2 + 1) / EARTH.gm)
    const period = 2 * Math.PI * Math.sqrt(a ** 3 / EARTH.gm)
    expect(norm(sub(propagate(r, v, period * 3, EARTH.gm).r, r))).toBeLessThan(0.01)
  })
})

describe('발사 기회', () => {
  it('2026년 말 이후 화성의 좋은 기회는 2028년 11~12월이다', () => {
    const { best } = launchOpportunities('mars', 'orbit', DAY)
    expect(best.day).toBeGreaterThan(calendarToJd({ year: 2028, month: 10, day: 20 }))
    expect(best.day).toBeLessThan(calendarToJd({ year: 2029, month: 1, day: 15 }))
  })

  it('달로 가는 데는 약 3.1~3.2 km/s가 든다 (아폴로와 같은 값)', () => {
    const plan = planFlight(design({ destination: 'moon', tofDays: 4 }))
    expect(plan.injectionDv).toBeGreaterThan(3.05)
    expect(plan.injectionDv).toBeLessThan(3.25)
  })
})

describe('비행 경로', () => {
  it.each(Object.keys(DESTINATIONS))('%s: 발사장에서 떠나 끊김 없이 목적지에 닿는다', (id) => {
    const destination = DESTINATIONS[id]
    const mission = destination.missions[0]
    const { best } = launchOpportunities(id, mission, DAY, 24, 12)
    const plan = planFlight(design({ destination: id, mission, launchDay: best.day, tofDays: best.tof }))
    const start = craftPosition(plan, plan.launchJd)
    expect(norm(sub(start.helio, start.earth))).toBeCloseTo(EARTH.radius, 0)
    const end = craftPosition(plan, plan.arriveJd)
    expect(norm(sub(end.helio, end.target)) / destination.radius).toBeCloseTo(mission === 'land' ? 1 : destination.periapsis, 2)

    // 어느 구간에서도 순간이동하지 않는다: 이웃한 두 점 사이 속도가 100 km/s를 넘지 않는다
    const total = plan.arriveJd - plan.injectJd
    const times = []
    for (let i = 0; i <= 300; i++) {
      times.push(plan.launchJd + ((plan.injectJd - plan.launchJd) * i) / 300)
      times.push(plan.injectJd + (total * (i / 300) ** 4) / 2, plan.arriveJd - (total * (i / 300) ** 4) / 2)
      times.push(plan.arriveJd + (5 * i) / 300)
    }
    times.sort((a, b) => a - b)
    let previous = null
    for (const jd of times) {
      const { helio } = craftPosition(plan, jd)
      expect(Number.isFinite(helio.x + helio.y + helio.z)).toBe(true)
      if (previous && jd - previous.jd > 1e-5) expect(norm(sub(helio, previous.helio)) / ((jd - previous.jd) * 86_400)).toBeLessThan(100)
      previous = { jd, helio }
    }
  })
})

describe('로켓', () => {
  it('팰컨 9과 비슷한 설계는 이륙 무게와 추력도 비슷하다', () => {
    const falcon = design({ payload: 100, diameter: 3.7 })
    falcon.stages = [
      { engine: 'merlin', count: 9, prop: 411 },
      { engine: 'merlinVac', count: 1, prop: 107 },
    ]
    const stats = rocketStats(falcon, 8000, planFlight(falcon))
    expect(stats.liftoffMass / 1000).toBeGreaterThan(530)
    expect(stats.liftoffMass / 1000).toBeLessThan(580)
    expect(stats.liftoffTwr).toBeGreaterThan(1.3)
    expect(stats.liftoffTwr).toBeLessThan(1.5)
  })

  it('나로우주센터는 남쪽으로만 쏘아 케네디보다 속도가 더 든다', () => {
    const need = (site) => {
      const d = design({ site })
      return evaluate(d).rocket.ascent.total
    }
    expect(need('naro') - need('kennedy')).toBeGreaterThan(0.25)
  })

  it('크기 자동 맞춤은 필요한 속도를 채운다', () => {
    const d = design({ payload: 1500 })
    const plan = planFlight(d)
    const { rocket } = evaluate(autoSize(d, plan), {}, plan)
    expect(rocket.margin).toBeGreaterThan(0)
    expect(rocket.liftoffTwr).toBeGreaterThan(1.2)
  })
})

describe('임무 평가', () => {
  it('알아서 맞추기는 달·화성·토성에서 쓸 만한 우주선을 만든다', () => {
    for (const [destination, mission] of [['moon', 'land'], ['mars', 'land'], ['saturn', 'orbit']]) {
      const d = autoDesign(design({ destination, mission }), DAY)
      expect(evaluate(d).probability).toBeGreaterThan(0.75)
    }
  })

  it('공기가 없는 달에 낙하산으로 내리면 반드시 실패하고, 조언대로 고치면 해결된다', () => {
    const base = autoDesign(design({ mission: 'land' }), DAY)
    const bad = { ...base, landing: 'chute' }
    const result = evaluate(bad)
    expect(result.probability).toBe(0)
    const outcome = rollOutcome(result, 7)
    expect(outcome.success).toBe(false)
    expect(outcome.risk.id).toBe('noAir')
    expect(evaluate(applyFix(bad, outcome.risk.fix)).probability).toBeGreaterThan(0.8)
  })

  it('엔진을 7개 이상 묶으면 하나가 꺼져도 버틴다', () => {
    expect(clusterFailure(0.01, 9)).toBeLessThan(clusterFailure(0.01, 1))
    expect(clusterFailure(0.01, 5)).toBeGreaterThan(0.04)
  })

  it('많이 발사하면 성공 비율이 계산한 확률에 가까워진다', () => {
    const d = autoDesign(design({ destination: 'saturn', mission: 'orbit' }), DAY)
    const result = evaluate({ ...d, redundancy: false, shield: 'none', reserve: 8 })
    let success = 0
    for (let seed = 0; seed < 4000; seed++) {
      const outcome = rollOutcome(result, seed * 7919)
      if (outcome.success) success += 1
      else {
        expect(outcome.endJd).toBeGreaterThan(result.plan.launchJd)
        expect(outcome.endJd).toBeLessThanOrEqual(result.plan.arriveJd)
      }
    }
    expect(Math.abs(success / 4000 - result.probability)).toBeLessThan(0.03)
  })
})

describe('갈 수 없는 설계', () => {
  it('고를 수 없는 임무에는 모두 까닭이 있다', () => {
    for (const [id, { missions }] of Object.entries(DESTINATIONS)) {
      const blocked = Object.keys(MISSION_TYPES).filter((type) => !missions.includes(type))
      expect(Object.keys(MISSION_LIMITS[id] ?? {}).sort(), id).toEqual(blocked.sort())
    }
  })

  const day = calendarToJd({ year: 2026, month: 12, day: 21 })
  const { best } = launchOpportunities('ceres', 'land', day)
  const design = { ...DEFAULT_DESIGN, destination: 'ceres', mission: 'land', landing: 'propulsive', launchDay: best.day, tofDays: best.tof }

  it('세레스 착륙을 화학 엔진으로 하면 까닭을 알려 주고, 로켓 모양은 그릴 수 있다', () => {
    const result = evaluate(design)
    expect(result.impossible).toContain('세레스')
    expect(result.rocket).toBeUndefined()
    expect(rocketShape(design).length).toBeGreaterThan(10)
  })

  it('자동으로 맞추면 갈 수 있는 설계가 된다', () => {
    const fixed = evaluate(autoDesign(design, day))
    expect(fixed.impossible).toBeUndefined()
    expect(fixed.probability).toBeGreaterThan(0.5)
  })
})
