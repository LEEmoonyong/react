import { beforeEach, describe, expect, it } from 'vitest'
import { calendarToJd } from '../../astro/time.js'
import { useLabStore } from '../labStore.js'
import { DEFAULT_DESIGN } from '../mission.js'
import { LINGER_SECONDS, shipStates, updateShips } from '../shipScene.js'
import { planFlight } from '../trajectory.js'

const launchDay = calendarToJd({ year: 2027, month: 1, day: 5 })
const design = { ...DEFAULT_DESIGN, launchDay, tofDays: 4.5 }
const plan = planFlight(design)
const S = 1 / 86_400

function start(success) {
  const endJd = success ? plan.arriveJd : plan.launchJd + 1
  const mission = { id: 'ship:test', design, plan, revealed: false, outcome: { success, endJd, risk: success ? null : { id: 'engine' } } }
  useLabStore.setState({ missions: [mission], activeId: mission.id, leavingId: null })
  updateShips(endJd - S, 'educational', 0.1)
  return endJd
}
const now = () => shipStates.get('ship:test')

describe('임무가 끝난 우주선', () => {
  beforeEach(() => {
    shipStates.clear()
    useLabStore.setState({ missions: [], activeId: null, leavingId: null })
  })

  it('성공하면 잠깐 머문 뒤 사라지고 기록에는 남는다', () => {
    const end = start(true)
    updateShips(end + S, 'educational', 0.1)
    expect(now()).toMatchObject({ visible: true, present: true })
    for (let t = 0; t < LINGER_SECONDS; t += 0.1) updateShips(end + S, 'educational', 0.1)
    expect(now()).toMatchObject({ visible: false, present: false })
    expect(useLabStore.getState().missions[0].revealed).toBe(true)
  })

  it('실패하면 우주선은 바로, 경로는 잠깐 뒤 사라진다', () => {
    const end = start(false)
    updateShips(end + S, 'educational', 0.1)
    expect(now()).toMatchObject({ visible: false, present: true })
    for (let t = 0; t < LINGER_SECONDS; t += 0.1) updateShips(end + S, 'educational', 0.1)
    expect(now().present).toBe(false)
  })

  it('시간이 멈춰 있는 동안에는 사라지지 않는다', () => {
    const end = start(true)
    for (let i = 0; i < 1000; i++) updateShips(end + S, 'educational', 0)
    expect(now().visible).toBe(true)
  })

  it('안내판을 닫은 뒤 시간을 되감아도 끝난 우주선은 다시 나오지 않는다', () => {
    const end = start(true)
    for (let t = 0; t <= LINGER_SECONDS; t += 0.1) updateShips(end + S, 'educational', 0.1)
    useLabStore.getState().setActive(null)
    updateShips(end - 1, 'educational', 0.1)
    expect(now()).toBeUndefined()
  })
})
