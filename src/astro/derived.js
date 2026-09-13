import { AU_KM, C_KM_S, GM_SUN_KM3_S2, SECONDS_PER_DAY } from './constants.js'
import { TAU } from './math.js'

// 정보 패널에 보여 줄 파생 값

/** 빛이 거리 d(AU)를 가는 데 걸리는 시간, 초 */
export function lightTimeSeconds(distanceAU) {
  return (distanceAU * AU_KM) / C_KM_S
}

/** vis-viva 식 v = √(GM(2/r − 1/a)) 로 구한 공전 속도, km/s */
export function visVivaSpeedKmS(rAU, aAU, gm = GM_SUN_KM3_S2) {
  return Math.sqrt(gm * (2 / (rAU * AU_KM) - 1 / (aAU * AU_KM)))
}

/** 케플러 제3법칙 P = 2π√(a³/GM) 로 구한 공전 주기, 일 */
export function orbitalPeriodDays(aAU, gm = GM_SUN_KM3_S2) {
  return (TAU * Math.sqrt((aAU * AU_KM) ** 3 / gm)) / SECONDS_PER_DAY
}

export function perihelionAU(aAU, e) {
  return aAU * (1 - e)
}

export function aphelionAU(aAU, e) {
  return aAU * (1 + e)
}

/** 이심근점이각 E → 진근점이각 ν, 라디안 */
export function trueAnomalyFromEccentric(E, e) {
  return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2))
}
