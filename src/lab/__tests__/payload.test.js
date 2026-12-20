import { describe, expect, it } from 'vitest'
import { calendarToJd } from '../../astro/time.js'
import { makeBlueprint, maxPayload } from '../blueprint.js'
import { DESTINATIONS } from '../parts.js'
import { payloadAdvice, REAL_PAYLOADS, rocketClass } from '../payload.js'

const DAY = calendarToJd({ year: 2026, month: 12, day: 22 })

describe('탑재량 안내', () => {
  it('최대 탑재량까지는 추천 설계도가 있고, 그보다 무거우면 없다', () => {
    const limit = maxPayload('pluto', 'flyby', DAY)
    expect(limit).toBeGreaterThan(500)
    expect(limit).toBeLessThan(5000)
    expect(makeBlueprint('pluto', 'flyby', limit, DAY)).not.toBeNull()
    expect(makeBlueprint('pluto', 'flyby', limit + 50, DAY)).toBeNull()
  }, 20_000)

  it('짐이 무거우면 훨씬 큰 로켓이 필요하고 무리한 무게라고 알린다', () => {
    const light = payloadAdvice('uranus', 100, makeBlueprint('uranus', 'orbit', 100, DAY).liftoffMass)
    const heavy = payloadAdvice('uranus', 4800, makeBlueprint('uranus', 'orbit', 4800, DAY).liftoffMass)
    expect(light.heavy).toBe(false)
    expect(heavy.heavy).toBe(true)
    expect(heavy.tons).toBeGreaterThan(light.tons * 3)
    expect(heavy.rocket).toBe('스타십급 로켓')
    expect(heavy.reason).toBe('실제로 보낸 장비의 46배이고, 달에 사람을 보낸 새턴 V보다 큰 로켓이 필요합니다')
    expect(payloadAdvice('pluto', 500, 1e6).reason).toBe('실제로 보낸 장비의 17배입니다')
    expect(rocketClass(50)).toBe('누리호보다 작은 로켓')
  })

  it('모든 목적지에 견줄 실제 장비가 있다', () => {
    expect(Object.keys(REAL_PAYLOADS).sort()).toEqual(Object.keys(DESTINATIONS).sort())
  })
})
