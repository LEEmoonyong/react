import { describe, expect, it } from 'vitest'
import {
  AU_KM,
  C_KM_S,
  GM_SUN_KM3_S2,
  JD_J2000,
  JD_UNIX_EPOCH,
  OBLIQUITY_J2000_DEG,
  SECONDS_PER_DAY,
} from '../constants.js'

describe('천문 상수', () => {
  it('태양빛이 1 AU를 오는 데 약 499.005초 걸린다', () => {
    expect(AU_KM / C_KM_S).toBeCloseTo(499.005, 3)
  })

  it('2000-01-01 12:00 UTC의 율리우스일이 J2000과 같다', () => {
    const jd = Date.UTC(2000, 0, 1, 12) / (SECONDS_PER_DAY * 1000) + JD_UNIX_EPOCH
    expect(jd).toBe(JD_J2000)
  })

  it('1 AU 원궤도의 공전 주기가 항성년(약 365.257일)과 같다', () => {
    const periodDays = (2 * Math.PI * Math.sqrt(AU_KM ** 3 / GM_SUN_KM3_S2)) / SECONDS_PER_DAY
    expect(periodDays).toBeCloseTo(365.257, 2)
  })

  it('황도경사는 약 23.44도다', () => {
    expect(OBLIQUITY_J2000_DEG).toBeCloseTo(23.4393, 4)
  })
})
