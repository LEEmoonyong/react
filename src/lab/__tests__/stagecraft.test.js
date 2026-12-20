import { describe, expect, it } from 'vitest'
import { calendarToJd } from '../../astro/time.js'
import { launchOpportunities } from '../launchWindows.js'
import { DEFAULT_DESIGN } from '../mission.js'
import { DESTINATIONS } from '../parts.js'
import { flightEvent, flightState } from '../stagecraft.js'
import { craftPosition, planFlight } from '../trajectory.js'
import { norm, sub } from '../vec.js'

const DAY = calendarToJd({ year: 2026, month: 12, day: 20 })
const S = 1 / 86_400

function missionTo(destination, landing) {
  const { best } = launchOpportunities(destination, 'land', DAY, 24, 12)
  const stages = ['merlin', 'merlinVac', 'rl10'].map((engine) => ({ engine, count: 1, prop: 50 }))
  const design = { ...DEFAULT_DESIGN, site: 'naro', destination, mission: 'land', launchDay: best.day, tofDays: best.tof, landing, stages, booster: 'small', boosterCount: 2 }
  return { design, plan: planFlight(design) }
}

describe('발사 순서', () => {
  const mission = missionTo('mars', 'chuteRetro')
  const at = (seconds) => flightState(mission, mission.plan.launchJd + seconds * S)

  it('보조 로켓 → 1단 → 페어링 → 2단 순서로 떨어진다', () => {
    expect(at(60)).toMatchObject({ boosters: true, dropped: 0, fairing: true, burning: true })
    expect(at(130)).toMatchObject({ boosters: false, dropped: 0, fairing: true })
    expect(at(200)).toMatchObject({ dropped: 1, fairing: true })
    expect(at(300)).toMatchObject({ dropped: 1, fairing: false })
    expect(at(500)).toMatchObject({ dropped: 2 })
    expect(flightState(mission, mission.plan.injectJd + 500 * S).dropped).toBe(3)
  })

  it('안내 문구가 장면과 맞는다', () => {
    expect(flightEvent(mission, mission.plan.launchJd + 170 * S)).toBe('1단 분리')
    expect(flightEvent(mission, mission.plan.launchJd + 250 * S)).toBe('페어링 분리')
    expect(flightEvent(mission, mission.plan.arriveJd - 100 * S)).toBe('낙하산 펼침')
  })
})

describe('착륙', () => {
  const before = (mission, seconds) => flightState(mission, mission.plan.arriveJd - seconds * S)

  it('화성에서는 낙하산을 폈다가 역추진할 때 떼어 낸다', () => {
    const mission = missionTo('mars', 'chuteRetro')
    expect(before(mission, 300)).toMatchObject({ chute: 0, burning: false })
    expect(before(mission, 300).entry).toBeGreaterThan(0.5)
    expect(before(mission, 80)).toMatchObject({ chute: 1, burning: false })
    expect(before(mission, 15)).toMatchObject({ chute: 0, burning: true })
  })

  it('공기가 없는 달에서는 낙하산이 나오지 않는다', () => {
    const mission = missionTo('moon', 'propulsive')
    expect(before(mission, 100)).toMatchObject({ chute: 0, entry: 0, burning: true })
  })

  it.each(['mars', 'moon', 'venus'])('%s: 속도를 줄이며 내려와 사뿐히 닿는다', (id) => {
    const { plan } = missionTo(id, 'propulsive')
    const height = (seconds) => {
      const { helio, target } = craftPosition(plan, plan.arriveJd - seconds * S)
      return norm(sub(helio, target)) - DESTINATIONS[id].radius
    }
    let previous = Infinity
    for (let seconds = 600; seconds >= 0; seconds -= 20) {
      expect(height(seconds)).toBeLessThan(previous)
      previous = height(seconds)
    }
    expect((height(10) - height(0)) / 10).toBeLessThan(0.02) // 20 m/s
    // 착지 순간에 튀지 않는다
    const { helio, target } = craftPosition(plan, plan.arriveJd)
    const after = craftPosition(plan, plan.arriveJd + S)
    expect(norm(sub(sub(helio, target), sub(after.helio, after.target)))).toBeLessThan(1)
  })
})
