import { describe, expect, it } from 'vitest'
import { calendarToJd } from '../../astro/time.js'
import { BODIES } from '../../data/bodies.js'
import { bodyPositions } from '../../sim/bodyPositions.js'
import { sceneRadius } from '../../sim/scale.js'
import { updateScenePositions } from '../../sim/scenePositions.js'
import { DEFAULT_DESIGN } from '../mission.js'
import { missionPosition, paceRate, shipScenePosition } from '../shipScene.js'
import { launchOpportunities } from '../launchWindows.js'
import { craftPosition, planFlight } from '../trajectory.js'
import { norm, sub } from '../vec.js'

const DAY = calendarToJd({ year: 2026, month: 12, day: 20 })
const planFor = (destination, mission) => {
  const { best } = launchOpportunities(destination, mission, DAY, 24, 12)
  return planFlight({ ...DEFAULT_DESIGN, site: 'naro', destination, mission, launchDay: best.day, tofDays: best.tof })
}

describe.each([
  ['moon', 'land'],
  ['mars', 'land'],
  ['jupiter', 'orbit'],
])('%s %s의 씬 위치', (destination, mission) => {
  const plan = planFor(destination, mission)

  it.each(['educational', 'real'])('%s 스케일: 지구 표면에서 떠나 그려진 목적지에 닿는다', (mode) => {
    const start = shipScenePosition(plan, craftPosition(plan, plan.launchJd), mode).position
    const atLaunch = updateAt(plan.launchJd, mode)
    expect(norm(sub(start, atLaunch.get('earth'))) / sceneRadius(BODIES.earth.radiusKm, mode)).toBeCloseTo(1, 2)

    const end = shipScenePosition(plan, craftPosition(plan, plan.arriveJd), mode).position
    const ratio = norm(sub(end, updateAt(plan.arriveJd, mode).get(destination))) / sceneRadius(BODIES[destination].radiusKm, mode)
    if (mission === 'land') expect(ratio).toBeCloseTo(1, 2)
    else expect(ratio).toBeLessThan(5)
  })

  it('교육용 스케일에서 순간이동하지 않는다', () => {
    let previous = null
    let longest = 0
    let total = 0
    for (let i = 0; i <= 4000; i++) {
      const jd = plan.injectJd + ((plan.arriveJd - plan.injectJd) * i) / 4000
      const { position } = shipScenePosition(plan, craftPosition(plan, jd), 'educational')
      if (previous) {
        const step = norm(sub(position, previous))
        longest = Math.max(longest, step)
        total += step
      }
      previous = position
    }
    expect(longest / total).toBeLessThan(0.12)
  })
})

function updateAt(jd, mode) {
  updateScenePositions(jd, mode, bodyPositions)
  return bodyPositions
}

describe('비행 연출', () => {
  const plan = planFor('mars', 'land')

  it('추력이 모자란 로켓은 발사대를 떠나지 못한다', () => {
    const mission = { plan, outcome: { success: false, risk: { id: 'thrust' } } }
    const now = missionPosition(mission, plan.launchJd + 14 / 86_400)
    expect(norm(sub(now.helio, now.earth))).toBeCloseTo(BODIES.earth.radiusKm, -1)
  })

  it('자동 시간 조절로 발사에서 도착까지 1~2분에 끝난다', () => {
    let jd = plan.launchJd
    let seconds = 0
    while (jd < plan.arriveJd && seconds < 300) {
      jd += (paceRate(plan, jd) * 0.1) / 86_400
      seconds += 0.1
    }
    expect(seconds).toBeGreaterThan(50)
    expect(seconds).toBeLessThan(120)
  })
})
