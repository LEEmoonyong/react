import { DESTINATIONS } from './parts.js'
import { captureDv, injectionDv, planFlight, transferSpeeds } from './trajectory.js'

// 발사 기회 지도(포크찹 그래프): 발사일 × 비행 기간마다 람베르트 문제를 풀어 필요한 속도 변화를 구한다.

/** 임무에 따라 도착할 때 드는 속도 변화(km/s) */
export function arrivalCost(destination, mission, vInfinity) {
  if (mission === 'flyby') return 0.2 * vInfinity
  if (mission === 'land' && destination.atmosphere) return 0.15 * vInfinity
  if (mission === 'land') return Math.sqrt(vInfinity ** 2 + (2 * destination.gm) / destination.radius)
  return captureDv(destination, vInfinity)
}

/**
 * @returns {{days:number[], tofs:number[], cost:(number|null)[][], best:{day,tof,cost}, options:{day,tof,cost}[]}}
 *   cost[tof 순서][발사일 순서], options는 서로 떨어진 좋은 발사 기회 최대 3개
 */
export function launchOpportunities(destinationId, mission, startDay, columns = destinationId === 'moon' ? 31 : 72, rows = destinationId === 'moon' ? 12 : 34) {
  const destination = DESTINATIONS[destinationId]
  const [minTof, maxTof] = destination.tof
  const round = (tof) => Math.round(tof / destination.step) * destination.step
  const days = Array.from({ length: columns }, (_, i) => startDay + Math.round((i * destination.window) / (columns - 1)))
  const tofs = [...new Set(Array.from({ length: rows }, (_, i) => Number(round(minTof + (i * (maxTof - minTof)) / (rows - 1)).toFixed(3))))]
  const cache = new Map()
  const moon = destinationId === 'moon'
  const cost = tofs.map((tof) =>
    days.map((day) => {
      if (moon) return null
      const speeds = transferSpeeds(destinationId, day + 0.5, day + 0.5 + tof, cache)
      if (!speeds) return null
      const length = (v) => Math.hypot(v.x, v.y, v.z)
      return injectionDv(length(speeds.departure)) + arrivalCost(destination, mission, length(speeds.arrival))
    }),
  )
  if (moon) {
    // 달은 날마다 조건이 비슷해 성긴 격자로 충분하다
    tofs.forEach((tof, row) =>
      days.forEach((day, column) => {
        const plan = planFlight({ destination: 'moon', mission: 'flyby', site: 'kennedy', launchDay: day, tofDays: tof })
        if (plan) cost[row][column] = plan.injectionDv + arrivalCost(destination, mission, plan.vInfinityArrival)
      }),
    )
  }

  // 발사일마다 가장 싼 비행 기간을 고른 뒤, 이웃보다 낮은 골짜기를 찾는다
  const byDay = days.map((day, column) => {
    let best = null
    tofs.forEach((tof, row) => {
      const c = cost[row][column]
      if (c !== null && (!best || c < best.cost)) best = { day, tof, cost: c }
    })
    return best
  })
  const valleys = byDay.filter((item, i) => {
    if (!item) return false
    const around = byDay.slice(Math.max(0, i - 3), i + 4).filter(Boolean)
    return around.every((other) => other.cost >= item.cost)
  })
  const sorted = valleys.sort((a, b) => a.cost - b.cost)
  const options = sorted.filter((item) => item.cost < sorted[0].cost * 1.35).slice(0, 3)
  return { days, tofs, cost, best: options[0] ?? null, options: [...options].sort((a, b) => a.day - b.day) }
}
