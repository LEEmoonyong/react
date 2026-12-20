import { describe, expect, it } from 'vitest'
import { calendarToJd } from '../../astro/time.js'
import { checkRow, makeBlueprint } from '../blueprint.js'
import { DESTINATIONS } from '../parts.js'
import { DEFAULT_DESIGN, EMPTY_DESIGN, evaluate, fillDesign, missingParts } from '../mission.js'

const DAY = calendarToJd({ year: 2026, month: 12, day: 22 })
const keys = (design) => missingParts(design).map((part) => part.key)

describe('빈 설계', () => {
  it('아무것도 고르지 않으면 어떤 임무든 성공 확률이 0%다', () => {
    for (const [destination, mission] of [[null, null], ['moon', 'orbit'], ['mars', 'land']]) {
      expect(evaluate({ ...EMPTY_DESIGN, destination, mission }).probability).toBe(0)
    }
  })

  it('착륙 방식과 열 차폐막은 필요한 임무에서만 고르게 한다', () => {
    expect(keys({ ...EMPTY_DESIGN, destination: 'moon', mission: 'orbit' })).not.toContain('landing')
    expect(keys({ ...EMPTY_DESIGN, destination: 'moon', mission: 'land' })).toContain('landing')
    expect(keys({ ...EMPTY_DESIGN, destination: 'moon', mission: 'land' })).not.toContain('heatShield')
    expect(keys({ ...EMPTY_DESIGN, destination: 'mars', mission: 'land' })).toContain('heatShield')
  })

  it('하나라도 빠지면 0%, 모두 고르면 계산한 확률이 나온다', () => {
    const { design } = makeBlueprint('moon', 'orbit', 500, DAY)
    expect(evaluate({ ...design, power: null }).probability).toBe(0)
    expect(evaluate(design).probability).toBeGreaterThan(0.9)
    expect(missingParts(fillDesign({ ...EMPTY_DESIGN, payload: 300 }, { ...DEFAULT_DESIGN, launchDay: DAY }))).toEqual([])
  })
})

describe('추천 설계도', () => {
  it.each([['moon', 'orbit'], ['moon', 'land'], ['mars', 'land'], ['ceres', 'land'], ['jupiter', 'flyby']])('%s %s: 추천 설계는 자기 범위 안에 있고 확률이 높다', (destination, mission) => {
    const { design, probability, rows } = makeBlueprint(destination, mission, 500, DAY)
    expect(probability).toBeGreaterThan(0.8)
    for (const row of rows) expect(checkRow(design, row), row.id).toBe('good')
    for (const row of rows.filter((r) => r.kind === 'range')) {
      expect(row.min, row.id).toBeLessThanOrEqual(row.value)
      expect(row.max, row.id).toBeGreaterThanOrEqual(row.value)
    }
  })

  it('모든 임무에서 범위가 한 점으로 줄지 않고, 범위 안에서 섞은 설계가 잘 된다', () => {
    for (const [destination, { missions }] of Object.entries(DESTINATIONS)) {
      for (const mission of missions) {
        const { design, probability, rows } = makeBlueprint(destination, mission, 500, DAY)
        const prop = rows.find((row) => row.id === 'stage0.prop')
        expect(prop.max, `${destination} ${mission}`).toBeGreaterThan(prop.min)
        // 1단은 무겁고 엔진은 적은, 가장 뜨기 어려운 조합
        const heavy = structuredClone(design)
        heavy.stages.forEach((stage, i) => {
          stage.prop = rows.find((row) => row.id === `stage${i}.prop`).max
          if (i === 0) stage.count = rows.find((row) => row.id === 'stage0.count').min
        })
        expect(evaluate(heavy).probability, `${destination} ${mission}`).toBeGreaterThan(probability - 0.15)
      }
    }
  }, 30_000)

  it('범위를 벗어나거나 고르지 않은 항목을 알려 준다', () => {
    const { design, rows } = makeBlueprint('moon', 'orbit', 500, DAY)
    const row = rows.find((r) => r.id === 'stage0.prop')
    expect(checkRow({ ...design, stages: [{ ...design.stages[0], prop: row.max * 2 }, ...design.stages.slice(1)] }, row)).toBe('off')
    expect(checkRow(EMPTY_DESIGN, row)).toBe('empty')
  })

  it('보낼 방법이 없는 탑재량이면 null', () => {
    expect(makeBlueprint('ceres', 'land', 5000, DAY)).toBeNull()
    expect(makeBlueprint('mercury', 'orbit', 2000, DAY)).toBeNull()
  })
})
