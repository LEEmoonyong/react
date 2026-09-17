import { describe, expect, it } from 'vitest'
import { spacecraftPosition } from '../../../astro/spacecraft.js'
import { calendarToJd, utToTT } from '../../../astro/time.js'
import { MISSIONS } from '../../../data/space/missions.js'
import { spacecraftStats } from '../spacecraftStats.js'

const jd = (year, month, day, hour = 0, minute = 0) => calendarToJd({ year, month, day, hour, minute })

describe('spacecraftStats', () => {
  it('2026년 보이저 1호: 교신 중, 지구에서 전파가 약 23시간 걸린다', () => {
    const s = spacecraftStats('voyager1', jd(2026, 9, 17))
    expect(s.status).toBe('flying')
    expect(s.signalSeconds / 3600).toBeGreaterThan(22)
    expect(s.signalSeconds / 3600).toBeLessThan(24.5)
    expect(s.events.every((event) => event.past)).toBe(true)
  })

  it('발사 전, 교신 종료 뒤 상태를 구분한다', () => {
    expect(spacecraftStats('newHorizons', jd(2000, 1, 1)).status).toBe('before')
    expect(spacecraftStats('pioneer10', jd(2010, 1, 1)).status).toBe('silent')
    expect(spacecraftStats('pioneer11', jd(1990, 1, 1)).status).toBe('flying')
  })

  it('사건 목록의 행성 근접 통과 시각에 탐사선이 그 행성 곁(0.02 AU 안)에 있다', async () => {
    const { heliocentricPosition } = await import('../../../astro/ephemeris.js')
    for (const [id, mission] of Object.entries(MISSIONS)) {
      for (const event of mission.events.filter((e) => e.planet)) {
        const [year, month, day, hour, minute] = event.date
        const t = utToTT(jd(year, month, day, hour, minute))
        const p = spacecraftPosition(id, t)
        const planet = heliocentricPosition(event.planet, t)
        expect(Math.hypot(p.x - planet.x, p.y - planet.y, p.z - planet.z), `${id} ${event.label}`).toBeLessThan(0.02)
      }
    }
  })

  it('모든 임무의 첫 사건은 발사다', () => {
    for (const id of Object.keys(MISSIONS)) {
      const s = spacecraftStats(id, jd(2026, 1, 1))
      expect(s.events[0].label).toBe('발사')
    }
  })
})
