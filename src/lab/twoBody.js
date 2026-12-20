import { cross, add, dot, norm, scale } from './vec.js'

// 실제 우주 임무 설계에서 쓰는 두 가지 이체 문제 풀이. 단위는 km, km/s, 초, km³/s².

/** 스툼프 함수 C(z), S(z) */
function stumpff(z) {
  if (z > 1e-6) {
    const s = Math.sqrt(z)
    return [(1 - Math.cos(s)) / z, (s - Math.sin(s)) / (s * z)]
  }
  if (z < -1e-6) {
    const s = Math.sqrt(-z)
    return [(Math.cosh(s) - 1) / -z, (Math.sinh(s) - s) / (s * -z)]
  }
  return [0.5 - z / 24, 1 / 6 - z / 120]
}

/**
 * 람베르트 문제: 두 위치와 비행 시간을 주면 그 사이를 잇는 궤도의 출발·도착 속도를 구한다 (한 바퀴 미만).
 * 보편 변수 z에 대해 비행 시간이 단조 증가하므로 이분법으로 푼다 (Curtis, Orbital Mechanics 5.3).
 * @param {{x,y,z}} normal 이 방향에서 볼 때 반시계로 도는 궤도를 고른다
 * @returns {{v1, v2} | null}
 */
export function lambert(r1, r2, dt, mu, normal) {
  const d1 = norm(r1)
  const d2 = norm(r2)
  const c = dot(r1, r2) / (d1 * d2)
  let theta = Math.acos(Math.min(1, Math.max(-1, c)))
  if (dot(cross(r1, r2), normal) < 0) theta = 2 * Math.PI - theta
  const A = Math.sin(theta) * Math.sqrt((d1 * d2) / (1 - Math.cos(theta)))
  if (!Number.isFinite(A) || Math.abs(A) < 1e-6 * Math.sqrt(d1 * d2)) return null

  const y = (z) => {
    const [C, S] = stumpff(z)
    return d1 + d2 + (A * (z * S - 1)) / Math.sqrt(C)
  }
  const time = (z) => {
    const yz = y(z)
    if (yz <= 0) return -1
    const [C, S] = stumpff(z)
    return ((yz / C) ** 1.5 * S + A * Math.sqrt(yz)) / Math.sqrt(mu)
  }

  let lo = -400
  let hi = 4 * Math.PI ** 2 - 1e-7
  for (let i = 0; i < 70; i++) {
    const mid = (lo + hi) / 2
    if (time(mid) < dt) lo = mid
    else hi = mid
  }
  const z = (lo + hi) / 2
  const yz = y(z)
  if (!(yz > 0) || Math.abs(time(z) - dt) > 1e-3 * dt) return null
  const f = 1 - yz / d1
  const g = A * Math.sqrt(yz / mu)
  const gDot = 1 - yz / d2
  return {
    v1: scale(add(r2, r1, -f), 1 / g),
    v2: scale(add(scale(r2, gDot), r1, -1), 1 / g),
  }
}

/**
 * 이체 문제 전파: 지금 위치·속도에서 dt초 뒤(음수면 앞)의 위치와 속도.
 * 보편 변수 케플러 방정식을 라게르법으로 푼다. 타원·쌍곡선을 가리지 않고 수렴한다 (Conway 1986).
 */
export function propagate(r0, v0, dt, mu) {
  const d0 = norm(r0)
  const sigma = dot(r0, v0) / Math.sqrt(mu)
  const alpha = 2 / d0 - dot(v0, v0) / mu
  let time = dt
  if (alpha > 0) {
    const period = (2 * Math.PI) / (Math.sqrt(mu) * alpha ** 1.5)
    time = dt % period
  }
  const target = Math.sqrt(mu) * time
  // 첫 추정: 타원은 평균 운동, 쌍곡선은 로그로 늘어나는 근사
  let x
  if (alpha > 1e-14) x = target * alpha
  else {
    const a = 1 / Math.min(alpha, -1e-14)
    const sign = Math.sign(time) || 1
    const ratio = (-2 * mu * alpha * time) / (dot(r0, v0) + sign * Math.sqrt(-mu * a) * (1 - d0 * alpha))
    x = ratio > 1 ? sign * Math.sqrt(-a) * Math.log(ratio) : target / d0
  }
  let C = 0.5
  let S = 1 / 6
  for (let i = 0; i < 60; i++) {
    const z = alpha * x * x
    ;[C, S] = stumpff(z)
    const F = sigma * x * x * C + (1 - alpha * d0) * x ** 3 * S + d0 * x - target
    const dF = sigma * x * (1 - z * S) + (1 - alpha * d0) * x * x * C + d0
    const ddF = sigma * (1 - z * C) + (1 - alpha * d0) * x * (1 - z * S)
    const root = Math.sqrt(Math.abs(16 * dF * dF - 20 * F * ddF))
    const step = (5 * F) / (dF + Math.sign(dF) * root)
    x -= step
    if (Math.abs(step) < 1e-11 * Math.max(1, Math.abs(x))) break
  }
  const z = alpha * x * x
  ;[C, S] = stumpff(z)
  const f = 1 - (x * x * C) / d0
  const g = time - (x ** 3 * S) / Math.sqrt(mu)
  const r = add(scale(r0, f), v0, g)
  const d = norm(r)
  const fDot = (Math.sqrt(mu) / (d * d0)) * x * (z * S - 1)
  const gDot = 1 - (x * x * C) / d
  return { r, v: add(scale(r0, fDot), v0, gDot) }
}
