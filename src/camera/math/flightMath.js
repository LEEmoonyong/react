// 자유 비행 계산. 순수 함수만 둔다 (벡터는 {x, y, z}).

/** 눌린 키로 축 값(-1, 0, 1)을 만든다 */
export function axisValue(isPressed, positiveCodes, negativeCodes) {
  const positive = positiveCodes.some(isPressed) ? 1 : 0
  const negative = negativeCodes.some(isPressed) ? 1 : 0
  return positive - negative
}

/**
 * 거리 비례 속도(씬 단위/초).
 * 계수 1이면 "가장 가까운 표면까지의 거리를 약 1초에 가는" 속도라,
 * 다가갈수록 저절로 느려져 행성 표면에 부드럽게 접근하고 행성 사이에서는 빨라진다.
 */
export function flightSpeed(surfaceDistance, speedLevel, boost, { min = 1e-9, max = 1e10 } = {}) {
  return Math.min(Math.max(surfaceDistance * speedLevel * boost, min), max)
}

/** 프레임레이트와 무관한 지수 보간 비율: 1 − e^(−rate·dt) */
export function smoothingFactor(rate, dt) {
  return 1 - Math.exp(-rate * dt)
}

/**
 * 수평 고정 시점에서 위아래 회전을 ±maxPitch(라디안)로 제한한다.
 * @param {number} forwardUp 현재 시선 방향의 위쪽 성분 (월드 +Y와의 내적, -1~1)
 * @param {number} pitchDelta 이번에 돌리려는 각(라디안, 양수면 위로)
 * @returns {number} 실제로 돌릴 각
 */
export function clampPitchDelta(forwardUp, pitchDelta, maxPitch) {
  const current = Math.asin(Math.min(Math.max(forwardUp, -1), 1))
  const next = Math.min(Math.max(current + pitchDelta, -maxPitch), maxPitch)
  return next - current
}

/**
 * 가장 가까운 천체 표면.
 * @param {{x,y,z}} position
 * @param {{id:string, center:{x,y,z}, radius:number}[]} spheres
 * @returns {{id:string, surfaceDistance:number, centerDistance:number}}
 */
export function nearestSurface(position, spheres) {
  let best = { id: null, surfaceDistance: Infinity, centerDistance: Infinity }
  for (const { id, center, radius } of spheres) {
    const centerDistance = Math.hypot(position.x - center.x, position.y - center.y, position.z - center.z)
    const surfaceDistance = Math.max(centerDistance - radius, 0)
    if (surfaceDistance < best.surfaceDistance) best = { id, surfaceDistance, centerDistance }
  }
  return best
}

/**
 * 천체 안으로 들어가지 않게 밀어낸다. 표면에서 margin 비율만큼 떨어진 곳까지 밀고,
 * 속도의 안쪽 성분을 없앤다. 위치와 속도는 제자리에서 고친다.
 * @returns {boolean} 밀어냈는지
 */
export function resolveCollision(position, velocity, spheres, margin = 0.02) {
  let pushed = false
  for (const { center, radius } of spheres) {
    const dx = position.x - center.x
    const dy = position.y - center.y
    const dz = position.z - center.z
    const distance = Math.hypot(dx, dy, dz)
    const limit = radius * (1 + margin)
    if (distance >= limit || distance === 0) continue
    const nx = dx / distance
    const ny = dy / distance
    const nz = dz / distance
    position.x = center.x + nx * limit
    position.y = center.y + ny * limit
    position.z = center.z + nz * limit
    const inward = velocity.x * nx + velocity.y * ny + velocity.z * nz
    if (inward < 0) {
      velocity.x -= inward * nx
      velocity.y -= inward * ny
      velocity.z -= inward * nz
    }
    pushed = true
  }
  return pushed
}

/**
 * 기준 천체(카메라가 함께 따라 움직일 천체)를 고른다.
 * 반지름의 enter배 안으로 들어오면 잠그고, exit배 밖으로 나가야 풀어서 경계에서 깜빡이지 않게 한다.
 * 위성(parent가 있는 구)은 모행성 영향권 안에 있으므로 더 좁은 범위(moonEnter·moonExit)를 쓰고,
 * 모행성에 잠겨 있어도 위성 범위에 들어가면 위성으로 바꾼다.
 * @param {string|null} currentId
 * @param {{x,y,z}} position
 * @param {{id:string, parent?:string|null, center:{x,y,z}, radius:number}[]} spheres 태양은 넣지 않는다 (움직이지 않음)
 */
export function pickReferenceBody(
  currentId,
  position,
  spheres,
  { enter = 40, exit = 60, moonEnter = 10, moonExit = 15 } = {},
) {
  const ratioOf = ({ center, radius }) =>
    Math.hypot(position.x - center.x, position.y - center.y, position.z - center.z) / radius
  const enterOf = (sphere) => (sphere.parent ? moonEnter : enter)
  const exitOf = (sphere) => (sphere.parent ? moonExit : exit)

  const closest = (candidates) => {
    let best = null
    let bestRatio = Infinity
    for (const sphere of candidates) {
      const ratio = ratioOf(sphere)
      if (ratio < enterOf(sphere) && ratio < bestRatio) {
        best = sphere.id
        bestRatio = ratio
      }
    }
    return best
  }

  const current = spheres.find((s) => s.id === currentId)
  if (current && ratioOf(current) < exitOf(current)) {
    return closest(spheres.filter((s) => s.parent === currentId)) ?? currentId
  }
  return closest(spheres)
}
