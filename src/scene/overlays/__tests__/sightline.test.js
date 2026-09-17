import { describe, expect, it } from 'vitest'
import { calendarToJd } from '../../../astro/time.js'
import { countUntil, sightlineTrail, skyRadius } from '../sightline.js'

describe('화성 역행 자취', () => {
  const window = { from: 'earth', to: 'mars', startJdUT: calendarToJd({ year: 2026, month: 11, day: 1 }), endJdUT: calendarToJd({ year: 2027, month: 6, day: 1 }) }

  it('모든 점이 관측 천체를 중심으로 한 하늘 원 위에 있다', () => {
    const { positions } = sightlineTrail(window, 'educational')
    const r = skyRadius('educational')
    for (let i = 0; i < positions.length; i += 3) {
      expect(Math.hypot(positions[i], positions[i + 1], positions[i + 2])).toBeCloseTo(r, 3)
    }
  })

  const retrogradeDays = (scaleMode) => {
    const { jds, positions } = sightlineTrail(window, scaleMode)
    const angle = (i) => Math.atan2(-positions[i * 3 + 2], positions[i * 3]) // 씬 (x, -z) = 황도 (x, y)
    const days = []
    for (let i = 1; i < jds.length; i++) {
      const d = ((angle(i) - angle(i - 1) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI
      if (d < 0) days.push(jds[i])
    }
    return days
  }
  const STATION_1 = calendarToJd({ year: 2027, month: 1, day: 12 })
  const STATION_2 = calendarToJd({ year: 2027, month: 4, day: 3 })

  it('실제 스케일: 하늘 원 위의 각도가 1월 12일~4월 3일에만 반대로 움직인다 (역행)', () => {
    const days = retrogradeDays('real')
    // astronomy-engine 겉보기 황경으로 구한 정지 시점과 비교 (광행차·빛 시간 차이로 하루 정도 어긋날 수 있다)
    expect(Math.abs(days[0] - STATION_1)).toBeLessThan(2)
    expect(Math.abs(days.at(-1) - STATION_2)).toBeLessThan(2)
    expect(days.length).toBe(Math.round(days.at(-1) - days[0]) + 1) // 중간에 끊기지 않는다
  })

  it('교육용 스케일에서도 거의 같은 기간(1월 14일~3월 30일)에 역행이 보인다', () => {
    const days = retrogradeDays('educational')
    expect(Math.abs(days[0] - STATION_1)).toBeLessThan(7)
    expect(Math.abs(days.at(-1) - STATION_2)).toBeLessThan(7)
    expect(days.length).toBe(Math.round(days.at(-1) - days[0]) + 1)
  })

  it('countUntil', () => {
    const jds = new Float64Array([1, 2, 3, 4])
    expect(countUntil(jds, 0.5)).toBe(0)
    expect(countUntil(jds, 2)).toBe(2)
    expect(countUntil(jds, 9)).toBe(4)
  })
})
