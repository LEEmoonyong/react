// 자동 비행(Go-to) 경로 계산. 순수 함수만 둔다.

export function easeInOutCubic(t) {
  const x = Math.min(Math.max(t, 0), 1)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

/**
 * 로그 공간 보간: from^(1-s) × to^s.
 * 거리를 선형으로 보간하면 먼 거리에서는 순간이동하듯 빠르고 끝에서는 기어가듯 느려 보인다.
 */
export function logLerp(from, to, s) {
  return from ** (1 - s) * to ** s
}

/** 비행 시간(초). 거리 비율(자릿수)이 클수록 조금 더 걸리지만 1.5~6초로 제한한다 */
export function gotoDuration(fromDistance, toDistance) {
  const orders = Math.abs(Math.log10(Math.max(fromDistance, 1e-12) / Math.max(toDistance, 1e-12)))
  return Math.min(6, Math.max(1.5, 1.5 + 0.4 * orders))
}

/** 도착했을 때 카메라와 천체 중심 사이의 거리 */
export function arrivalDistance(radius) {
  return radius * 4
}
