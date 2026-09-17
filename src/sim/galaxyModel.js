import {
  BAR_ANGLE_DEG,
  BAR_HALF_LENGTH_KPC,
  GALAXY_RADIUS_KPC,
  LOCAL_ARM,
  SPIRAL_ARMS,
  armBeta,
  armRadius,
  polarToGalactocentric,
} from '../astro/galaxy.js'

// 우리 은하 개략 모형의 입자(빛나는 별 구름과 어두운 먼지)를 만든다.
// 모든 값은 은하 중심 좌표(kpc). 씬 좌표 변환은 Galaxy.jsx가 한다.
// 같은 seed면 늘 같은 모양이 나온다.

const DEG = Math.PI / 180

/** 시드가 있는 난수 (mulberry32) */
export function seededRandom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function gaussianFrom(random) {
  return () => {
    const u = Math.max(random(), 1e-12)
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random())
  }
}

// 구성 요소별 입자 수
export const GALAXY_COUNTS = {
  arms: 70_000,
  local: 3_000,
  nebulae: 2_500,
  disk: 45_000,
  bar: 28_000,
  core: 6_000,
  dust: 26_000,
}

const COLORS = {
  arm: [0.62, 0.74, 1.0], // 젊고 뜨거운 별: 푸른빛
  armWarm: [0.95, 0.9, 1.0],
  nebula: [1.0, 0.42, 0.62], // 전리 수소 영역(H II): 분홍
  disk: [1.0, 0.88, 0.72], // 나이 든 별: 노란빛
  bar: [1.0, 0.8, 0.52],
  core: [1.0, 0.9, 0.7],
  dust: [0.035, 0.022, 0.015],
}

/**
 * @returns {{
 *   light: { positions: Float32Array, colors: Float32Array, sizes: Float32Array, alphas: Float32Array, kinds: Uint8Array },
 *   dust: { positions: Float32Array, colors: Float32Array, sizes: Float32Array, alphas: Float32Array },
 * }}
 *  positions·sizes는 kpc. kinds: 0 나선팔, 1 국부 팔, 2 성운, 3 원반, 4 막대, 5 중심
 */
export function generateGalaxy({ seed = 20260917, counts = GALAXY_COUNTS } = {}) {
  const random = seededRandom(seed)
  const gaussian = gaussianFrom(random)
  const lightCount = counts.arms + counts.local + counts.nebulae + counts.disk + counts.bar + counts.core
  const light = {
    positions: new Float32Array(lightCount * 3),
    colors: new Float32Array(lightCount * 3),
    sizes: new Float32Array(lightCount),
    alphas: new Float32Array(lightCount),
    kinds: new Uint8Array(lightCount),
  }
  const dust = {
    positions: new Float32Array(counts.dust * 3),
    colors: new Float32Array(counts.dust * 3),
    sizes: new Float32Array(counts.dust),
    alphas: new Float32Array(counts.dust),
  }

  let n = 0
  const p = {}
  const push = (kind, point, color, size, alpha) => {
    light.positions.set([point.x, point.y, point.z], n * 3)
    light.colors.set(color, n * 3)
    light.sizes[n] = size
    light.alphas[n] = alpha
    light.kinds[n] = kind
    n++
  }

  const totalWeight = SPIRAL_ARMS.reduce((sum, arm) => sum + arm.weight, 0)
  const pickArm = () => {
    let r = random() * totalWeight
    for (const arm of SPIRAL_ARMS) {
      r -= arm.weight
      if (r <= 0) return arm
    }
    return SPIRAL_ARMS[0]
  }

  // 나선팔 위의 한 점: 반지름은 바깥으로 갈수록 드물게(지수 원반), 팔을 가로지르는 방향으로 퍼뜨린다
  const armPoint = (arm, spread = 1) => {
    const [r0, r1] = arm.rangeKpc
    let radius
    do radius = r0 - 3.6 * Math.log(Math.max(random(), 1e-9))
    while (radius > r1)
    const beta = armBeta(arm, radius)
    const width = arm.widthKpc * (0.7 + radius / 20) * spread
    return polarToGalactocentric(radius + gaussian() * width, beta + gaussian() * 0.02, gaussian() * (0.07 + radius * 0.006), p)
  }

  for (let i = 0; i < counts.arms; i++) {
    const arm = pickArm()
    const warm = random() < 0.35
    push(0, armPoint(arm), warm ? COLORS.armWarm : COLORS.arm, 0.14 + random() * 0.22, warm ? 0.5 : 0.7)
  }

  for (let i = 0; i < counts.local; i++) {
    const [b0, b1] = LOCAL_ARM.betaRangeDeg
    const beta = (b0 + random() * (b1 - b0)) * DEG
    const radius = armRadius(LOCAL_ARM, beta) + gaussian() * LOCAL_ARM.widthKpc
    push(1, polarToGalactocentric(radius, beta, gaussian() * 0.08, p), COLORS.arm, 0.1 + random() * 0.15, 0.55)
  }

  // 성운은 큰 팔의 가운데에 몰려 있다
  for (let i = 0; i < counts.nebulae; i++) {
    push(2, armPoint(pickArm(), 0.45), COLORS.nebula, 0.05 + random() * 0.1, 1.0)
  }

  // 원반: 지수 원반(길이 척도 2.6 kpc)의 나이 든 별
  for (let i = 0; i < counts.disk; i++) {
    let radius
    do radius = -2.6 * Math.log(Math.max(random() * random(), 1e-12))
    while (radius > GALAXY_RADIUS_KPC + 1 || radius < 0.8)
    const phi = random() * 2 * Math.PI
    p.x = radius * Math.cos(phi)
    p.y = radius * Math.sin(phi)
    p.z = gaussian() * (0.18 + radius * 0.01)
    push(3, p, COLORS.disk, 0.3 + random() * 0.35, 0.3)
  }

  // 막대: 태양–은하 중심 선에서 은경 +27° 쪽(태양에 가까운 끝)으로 기운 길쭉한 별 무리
  const barX = -Math.cos(BAR_ANGLE_DEG * DEG)
  const barY = Math.sin(BAR_ANGLE_DEG * DEG)
  for (let i = 0; i < counts.bar; i++) {
    let along
    do along = gaussian() * 1.9
    while (Math.abs(along) > BAR_HALF_LENGTH_KPC)
    const across = gaussian() * 0.55 * (1 - Math.abs(along) / (BAR_HALF_LENGTH_KPC * 1.6))
    p.x = along * barX - across * barY
    p.y = along * barY + across * barX
    p.z = gaussian() * 0.32 * Math.exp(-Math.abs(along) / 3)
    push(4, p, COLORS.bar, 0.2 + random() * 0.3, 0.28)
  }

  // 중심 팽대부
  for (let i = 0; i < counts.core; i++) {
    const r = 0.45
    p.x = gaussian() * r
    p.y = gaussian() * r
    p.z = gaussian() * r * 0.75
    push(5, p, COLORS.core, 0.12 + random() * 0.2, 0.3)
  }

  // 먼지: 나선팔 안쪽 가장자리를 따라 얇게 (충격파가 먼지를 모으는 곳)
  for (let i = 0; i < counts.dust; i++) {
    const arm = pickArm()
    const [r0, r1] = arm.rangeKpc
    let radius
    do radius = r0 - 4 * Math.log(Math.max(random(), 1e-9))
    while (radius > r1)
    const beta = armBeta(arm, radius)
    const inner = radius - arm.widthKpc * 0.9 + gaussian() * arm.widthKpc * 0.45
    polarToGalactocentric(inner, beta + gaussian() * 0.015, gaussian() * 0.04, p)
    dust.positions.set([p.x, p.y, p.z], i * 3)
    dust.colors.set(COLORS.dust, i * 3)
    dust.sizes[i] = 0.18 + random() * 0.25
    dust.alphas[i] = 0.35
  }

  return { light, dust }
}
