// 우주선 실험실의 작은 벡터 도구. 궤도 설계는 프레임마다 도는 계산이 아니라서 새 객체를 돌려준다.

export const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k })
export const sub = (a, b) => add(a, b, -1)
export const scale = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k })
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
export const norm = (a) => Math.hypot(a.x, a.y, a.z)
export const unit = (a) => scale(a, 1 / (norm(a) || 1))
export const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })
export const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t })

/** 단위 벡터 n을 축으로 v를 angle(라디안)만큼 돌린다 (로드리게스 공식) */
export function rotate(v, n, angle) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return add(add(scale(v, c), cross(n, v), s), n, dot(n, v) * (1 - c))
}

/** n을 축으로 a에서 b까지 도는 각 (0…2π) */
export function angleAbout(a, b, n) {
  const angle = Math.atan2(dot(n, cross(a, b)), dot(a, b))
  return angle < 0 ? angle + 2 * Math.PI : angle
}

export const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi)

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** 표준 정규분포의 누적 확률 Φ(x) (Abramowitz–Stegun 26.2.17, 오차 1e-7 이하) */
export function normalCdf(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x))
  const tail =
    (Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)) *
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return x >= 0 ? 1 - tail : tail
}
