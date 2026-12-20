import { describe, expect, it } from 'vitest'
import { moonlight, starVisibility, sunlightColor, twilightExposure } from '../groundState.js'

describe('지표면 하늘 빛', () => {
  const sunDown = { x: 0, y: -1, z: 0 }

  it('보름달이 높이 뜨면 가장 밝고, 삭이나 진 달은 빛이 없다', () => {
    expect(moonlight(sunDown, { x: 0, y: 1, z: 0 })).toBeCloseTo(1)
    expect(moonlight(sunDown, sunDown)).toBe(0)
    expect(moonlight({ x: 1, y: 0, z: 0 }, { x: -Math.cos(0.3), y: -Math.sin(0.3), z: 0 })).toBe(0)
  })

  it('햇빛은 낮게 뜰수록 붉고, 지면 사라진다', () => {
    const [noonR, , noonB] = sunlightColor(60)
    const [duskR, , duskB] = sunlightColor(3)
    expect(duskB / duskR).toBeLessThan(0.3 * (noonB / noonR))
    expect(sunlightColor(-5)).toEqual([0, 0, 0])
  })

  it('은하수는 천문박명이 끝나갈 때 나타나고 달빛에 묻힌다', () => {
    expect(starVisibility(-6, 0).milkyWay).toBe(0)
    expect(starVisibility(-20, 0)).toEqual({ stars: 1, milkyWay: 1 })
    expect(starVisibility(-20, 1).milkyWay).toBeLessThan(0.5)
  })

  it('낮에는 노출을 올리지 않는다', () => {
    expect(twilightExposure(30)).toBe(1)
    expect(twilightExposure(-9)).toBeCloseTo(twilightExposure(-40))
  })
})
