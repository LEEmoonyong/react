import { describe, expect, it } from 'vitest'
import { heliocentricPosition } from '../../astro/ephemeris.js'
import { spacecraftPosition } from '../../astro/spacecraft.js'
import { HORIZONS_FLYBYS } from '../../astro/__tests__/fixtures/horizonsFlybys.js'
import { calendarToJd, utToTT } from '../../astro/time.js'
import { BODIES } from '../../data/bodies.js'
import { sceneRadius, toScene } from '../scale.js'
import { spacecraftScenePosition } from '../spacecraftScene.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const scenePosition = (craft, jd, mode) =>
  spacecraftScenePosition(spacecraftPosition(craft, jd), (id) => heliocentricPosition(id, jd), mode)

describe('탐사선 씬 위치', () => {
  it.each(HORIZONS_FLYBYS)('교육용 스케일: $craft는 $planet 근접 통과 때 행성 구 바로 바깥에 있다', ({ craft, planet, jd }) => {
    const planetScene = toScene(heliocentricPosition(planet, jd), 'educational')
    const radius = sceneRadius(BODIES[planet].radiusKm, 'educational')
    const d = distance(scenePosition(craft, jd, 'educational'), planetScene)
    expect(d).toBeGreaterThan(radius * 1.2)
    expect(d).toBeLessThan(radius * 4)
  })

  it('실제 스케일에서는 보정하지 않는다', () => {
    const { craft, jd } = HORIZONS_FLYBYS[5]
    expect(scenePosition(craft, jd, 'real')).toEqual(toScene(spacecraftPosition(craft, jd), 'real'))
  })

  it('행성에서 멀면 보통 위치와 같다', () => {
    const jd = utToTT(calendarToJd({ year: 2026, month: 1, day: 1 }))
    expect(scenePosition('voyager1', jd, 'educational')).toEqual(toScene(spacecraftPosition('voyager1', jd), 'educational'))
  })

  // 최근접 무렵 실제로도 몇 시간 만에 행성을 반 바퀴 돌아가므로, 5분 간격으로 보면 끊기지 않아야 한다
  it('근접 통과 앞뒤로 위치가 끊기지 않는다 (5분 사이 이동이 행성 반지름의 절반 미만)', () => {
    const { craft, jd } = HORIZONS_FLYBYS[5] // 보이저 2호 – 해왕성
    let previous = scenePosition(craft, jd - 3, 'educational')
    let largest = 0
    for (let t = jd - 3; t <= jd + 3; t += 5 / 1440) {
      const p = scenePosition(craft, t, 'educational')
      largest = Math.max(largest, distance(p, previous))
      previous = p
    }
    const radius = sceneRadius(BODIES.neptune.radiusKm, 'educational')
    expect(largest).toBeLessThan(radius * 0.5)
  })
})
