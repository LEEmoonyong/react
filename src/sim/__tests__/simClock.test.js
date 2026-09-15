import { beforeEach, describe, expect, it } from 'vitest'
import { calendarToJd } from '../../astro/time.js'
import { getClockSnapshot, simClock } from '../simClock.js'

const START = calendarToJd({ year: 2026, month: 9, day: 14, hour: 12 })
const NOW_JD = calendarToJd({ year: 2026, month: 9, day: 14 })

beforeEach(() => {
  simClock.live = false
  simClock.paused = false
  simClock.rate = 1
  simClock.setJdUT(START)
})

describe('simClock', () => {
  it('1일/초로 2초 흐르면 이틀이 지난다', () => {
    simClock.rate = 86_400
    simClock.advance(2)
    expect(simClock.jdUT - START).toBeCloseTo(2, 9)
  })

  it('속도가 음수면 과거로 간다', () => {
    simClock.rate = -86_400
    simClock.advance(1)
    expect(simClock.jdUT - START).toBeCloseTo(-1, 9)
  })

  it('일시정지 중에는 시간이 흐르지 않지만 속도는 기억한다', () => {
    simClock.rate = 86_400
    simClock.setPaused(true)
    simClock.advance(5)
    expect(simClock.jdUT).toBe(START)
    expect(simClock.rate).toBe(86_400)
  })

  it('TT는 UT보다 델타T만큼 앞선다', () => {
    const deltaSeconds = (simClock.jdTT - simClock.jdUT) * 86_400
    expect(deltaSeconds).toBeGreaterThan(60)
    expect(deltaSeconds).toBeLessThan(80)
  })

  it('속도를 바꾸면 실시간 고정과 일시정지가 풀린다', () => {
    simClock.live = true
    simClock.paused = true
    simClock.setRate(3600)
    expect(simClock.live).toBe(false)
    expect(simClock.paused).toBe(false)
  })

  it('멈춤 상태에서 재생을 누르면 1배속으로 시작한다', () => {
    simClock.setRate(0)
    simClock.setPaused(true)
    simClock.togglePaused()
    expect(simClock.paused).toBe(false)
    expect(simClock.rate).toBe(1)
  })

  it('태양시 고정은 지금으로 돌아와 실시간 1배속이 된다', () => {
    simClock.rate = 86_400
    simClock.jumpTo(START - 365_000)
    simClock.lockRealtime()
    expect(simClock.live).toBe(true)
    expect(simClock.rate).toBe(1)
    expect(simClock.paused).toBe(false)
    expect(Math.abs(simClock.jdUT - NOW_JD)).toBeLessThan(400)
  })

  it('날짜 이동은 기본적으로 일시정지 상태로 둔다', () => {
    simClock.jumpTo(START + 100)
    expect(simClock.jdUT).toBe(START + 100)
    expect(simClock.paused).toBe(true)
    expect(simClock.live).toBe(false)
  })

  it('실시간 고정 중에는 속도와 무관하게 실제 시계를 따른다', () => {
    simClock.rate = 86_400
    simClock.live = true
    simClock.advance(10)
    expect(Math.abs(simClock.jdUT - NOW_JD)).toBeLessThan(400)
  })

  it('스냅숏은 알림을 받은 뒤 갱신된다', () => {
    simClock.setRate(3600)
    expect(getClockSnapshot().rate).toBe(3600)
  })
})
