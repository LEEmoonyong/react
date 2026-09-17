import trajectories from '../data/space/spacecraftTrajectories.json'

// 탐사선 궤적. JPL Horizons 위치를 줄여 둔 점들(scripts/fetch-spacecraft.mjs)을 시간에 대해 선형 보간한다.
// 줄일 때 보간 오차가 가장 가까운 천체까지 거리의 0.1%(최소 300 km) 안이 되도록 점을 남겼다.

const TRACKS = Object.fromEntries(
  Object.entries(trajectories.spacecraft).map(([id, rows]) => [
    id,
    {
      jd: Float64Array.from(rows, (row) => row[0]),
      x: Float64Array.from(rows, (row) => row[1]),
      y: Float64Array.from(rows, (row) => row[2]),
      z: Float64Array.from(rows, (row) => row[3]),
    },
  ]),
)

export const SPACECRAFT_IDS = Object.keys(TRACKS)

export const isSpacecraft = (id) => id in TRACKS

/** 궤적이 있는 기간 (JD, TDB) */
export function spacecraftSpan(id) {
  const { jd } = TRACKS[id]
  return { start: jd[0], end: jd[jd.length - 1] }
}

/** 발사 뒤, 자료 끝 전이면 true */
export function spacecraftActive(id, jdTT) {
  const { start, end } = spacecraftSpan(id)
  return jdTT >= start && jdTT <= end
}

/** jd가 들어가는 구간의 앞 점 번호 (구간 밖이면 양 끝) */
function segmentIndex(jd, t) {
  let lo = 0
  let hi = jd.length - 1
  if (t <= jd[lo]) return 0
  if (t >= jd[hi]) return hi - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (jd[mid] <= t) lo = mid
    else hi = mid
  }
  return lo
}

/**
 * 태양 중심 J2000 황도 위치(AU). 자료 기간 밖이면 가장 가까운 끝 점에 머문다.
 */
export function spacecraftPosition(id, jdTT, out = {}) {
  const { jd, x, y, z } = TRACKS[id]
  const i = segmentIndex(jd, jdTT)
  const f = Math.min(Math.max((jdTT - jd[i]) / (jd[i + 1] - jd[i]), 0), 1)
  out.x = x[i] + (x[i + 1] - x[i]) * f
  out.y = y[i] + (y[i + 1] - y[i]) * f
  out.z = z[i] + (z[i + 1] - z[i]) * f
  return out
}

/** 태양 기준 속도(AU/일). 보간 구간의 기울기 */
export function spacecraftVelocity(id, jdTT, out = {}) {
  const { jd, x, y, z } = TRACKS[id]
  const i = segmentIndex(jd, jdTT)
  const dt = jd[i + 1] - jd[i]
  out.x = (x[i + 1] - x[i]) / dt
  out.y = (y[i + 1] - y[i]) / dt
  out.z = (z[i + 1] - z[i]) / dt
  return out
}

/** 궤적 원본 점의 시각들 (궤적선을 그릴 때 이 점들을 꼭 포함한다) */
export function spacecraftSampleTimes(id) {
  return TRACKS[id].jd
}
