import { orbitalPlaneToEcliptic, solveKepler } from './kepler.js'

// 소천체 목록(public/data/small-bodies.json)의 위치 계산.
// 화면에서는 같은 식을 정점 셰이더(scene/shaders/smallBodies.vert.glsl)가 GPU에서 수만 개 동시에 계산한다.
// 이 파일은 그 식의 기준 구현이며 테스트와 데이터 확인에 쓴다.

/** 가우스 중력 상수 k: a = 1 AU인 궤도의 평균 운동, 라디안/일 */
export const GAUSS_K = 0.01720209895

/** 한 천체가 차지하는 칸 수: a, e, i, Ω, ω, M(기준 시각) */
export const CATALOG_STRIDE = 6

const DEG = Math.PI / 180

/**
 * 목록의 index번째 천체의 태양 중심 J2000 황도 위치(AU).
 * @param {number[]|Float32Array} data 한 무리의 평평한 배열
 * @param {number} days 기준 시각(referenceEpochJD)부터 흐른 일수(TT)
 */
export function catalogPosition(data, index, days, out = {}) {
  const o = index * CATALOG_STRIDE
  const a = data[o]
  const e = data[o + 1]
  const n = GAUSS_K / a ** 1.5
  const M = (data[o + 5] * DEG + n * days) % (2 * Math.PI)
  const E = solveKepler(M, e)
  const xp = a * (Math.cos(E) - e)
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E)
  return orbitalPlaneToEcliptic(xp, yp, data[o + 4] * DEG, data[o + 2] * DEG, data[o + 3] * DEG, out)
}
