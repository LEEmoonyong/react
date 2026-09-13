import { describe, expect, it } from 'vitest'
import { AU_KM, JD_J2000 } from '../constants.js'
import { moonGeocentric } from '../astronomyEngine.js'
import { toSpherical } from '../frames.js'

describe('달', () => {
  // 적도 좌표를 황도 좌표로 바꾸지 않았다면 황위가 ±28°까지 나온다
  it('18.6년 동안 황위는 ±5.3° 안, 거리는 35.6만–40.7만 km 안에 있다', () => {
    for (let d = 0; d < 6800; d += 1.5) {
      const { lat, r } = toSpherical(moonGeocentric(JD_J2000 + d))
      expect(Math.abs(lat)).toBeLessThan(5.35)
      expect(r * AU_KM).toBeGreaterThan(356_000)
      expect(r * AU_KM).toBeLessThan(407_000)
    }
  })
})
