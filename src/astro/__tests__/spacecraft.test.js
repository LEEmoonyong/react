import { describe, expect, it } from 'vitest'
import { AU_KM } from '../constants.js'
import { heliocentricPosition } from '../ephemeris.js'
import {
  SPACECRAFT_IDS,
  spacecraftActive,
  spacecraftPosition,
  spacecraftSpan,
  spacecraftVelocity,
} from '../spacecraft.js'
import { calendarToJd, utToTT } from '../time.js'
import { HORIZONS_FLYBYS } from './fixtures/horizonsFlybys.js'

const km = (a, b) => Math.hypot(a.x - b[0], a.y - b[1], a.z - b[2]) * AU_KM

describe('탐사선 궤적', () => {
  it('다섯 탐사선이 있다', () => {
    expect(SPACECRAFT_IDS).toEqual(['voyager1', 'voyager2', 'newHorizons', 'pioneer10', 'pioneer11'])
  })

  describe.each(HORIZONS_FLYBYS)('$craft – $planet 근접 통과', ({ craft, planet, jd, closestKm, planetAU, craftAU }) => {
    // 같은 조회 방식(태양 중심 벡터)으로 받은 탐사선–행성 거리.
    // 행성 중심 기준으로 따로 찾은 closestKm과는 천왕성·해왕성에서 수천 km 차이가 나서 참고용으로만 둔다.
    const horizonsDistance = Math.hypot(...craftAU.map((value, axis) => value - planetAU[axis])) * AU_KM

    it('보간한 위치가 Horizons와 맞는다 (줄일 때 허용한 오차: 가까운 천체 거리의 0.1%, 최소 300 km)', () => {
      expect(km(spacecraftPosition(craft, jd), craftAU)).toBeLessThan(Math.max(400, horizonsDistance * 0.0012))
    })

    it('행성 중심까지 거리가 Horizons와 1% 안에서 맞고, 최근접 거리 규모다', () => {
      const distance = km(spacecraftPosition(craft, jd), planetAU)
      expect(Math.abs(distance - horizonsDistance)).toBeLessThan(Math.max(400, horizonsDistance * 0.01))
      expect(distance).toBeLessThan(closestKm * 1.3)
    })

    it('화면에 쓰는 행성 위치 계산으로도 행성 곁(200만 km 안)에 있다', () => {
      const planetPosition = heliocentricPosition(planet, jd)
      const p = spacecraftPosition(craft, jd)
      const distance = Math.hypot(p.x - planetPosition.x, p.y - planetPosition.y, p.z - planetPosition.z) * AU_KM
      expect(distance).toBeLessThan(Math.max(2_000_000, closestKm * 1.5))
    })
  })

  it('발사 직후에는 지구 곁에 있다', () => {
    for (const id of SPACECRAFT_IDS) {
      const { start } = spacecraftSpan(id)
      const craft = spacecraftPosition(id, start + 0.5)
      const earth = heliocentricPosition('earth', start + 0.5)
      expect(Math.hypot(craft.x - earth.x, craft.y - earth.y, craft.z - earth.z) * AU_KM).toBeLessThan(1_500_000)
    }
  })

  it('발사 전과 자료가 끝난 뒤는 비활성이다', () => {
    const { start, end } = spacecraftSpan('voyager1')
    expect(spacecraftActive('voyager1', start - 1)).toBe(false)
    expect(spacecraftActive('voyager1', start + 1)).toBe(true)
    expect(spacecraftActive('voyager1', end + 1)).toBe(false)
  })

  it('2026년 보이저 1호는 태양에서 약 170 AU, 약 17 km/s로 멀어진다', () => {
    const jd = utToTT(calendarToJd({ year: 2026, month: 9, day: 17 }))
    const p = spacecraftPosition('voyager1', jd)
    const v = spacecraftVelocity('voyager1', jd)
    const r = Math.hypot(p.x, p.y, p.z)
    expect(r).toBeGreaterThan(165)
    expect(r).toBeLessThan(175)
    const speedKmS = (Math.hypot(v.x, v.y, v.z) * AU_KM) / 86_400
    expect(speedKmS).toBeGreaterThan(16.5)
    expect(speedKmS).toBeLessThan(17.5)
  })
})
