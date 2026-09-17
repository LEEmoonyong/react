import { DEG } from './math.js'

// 태양권 경계 개략도.
// 태양풍이 성간 물질과 부딪히는 곳이라 성간풍이 불어오는 쪽(앞쪽)은 눌리고 반대쪽은 길게 늘어진 모양이다.
// 크기는 보이저 1·2호가 지나간 거리에 맞춘 개략값이다 (말단 충격파는 두 값 사이인 88 AU로 둔다).
//   말단 충격파: 보이저 1호 94 AU(2004), 보이저 2호 84 AU(2007)
//   태양권계면: 보이저 1호 121 AU(2012), 보이저 2호 119 AU(2018)

/** 성간풍이 불어오는 방향(태양권의 앞쪽): 황경 255.4°, 황위 5.2° (IBEX) */
export const NOSE_DIRECTION = (() => {
  const lon = 255.4 * DEG
  const lat = 5.2 * DEG
  return { x: Math.cos(lat) * Math.cos(lon), y: Math.cos(lat) * Math.sin(lon), z: Math.sin(lat) }
})()

export const HELIOSPHERE_BOUNDARIES = [
  { id: 'terminationShock', name: '말단 충격파', noseAU: 88 },
  { id: 'heliopause', name: '태양권계면', noseAU: 120 },
]

/** 꼬리 쪽은 앞쪽보다 이 배수만큼 멀다 (실제 꼬리는 훨씬 길지만 개략도라 줄였다) */
const TAIL_STRETCH = 0.8

/**
 * 방향 d(단위 벡터, 황도 좌표)에서의 경계 거리(AU).
 * 앞쪽에서 noseAU, 뒤쪽으로 갈수록 늘어나 꼬리 방향에서 noseAU × 1.8.
 */
export function boundaryDistance(noseAU, direction) {
  const cos = direction.x * NOSE_DIRECTION.x + direction.y * NOSE_DIRECTION.y + direction.z * NOSE_DIRECTION.z
  const back = (1 - cos) / 2 // 0: 앞쪽, 1: 꼬리 쪽
  return noseAU * (1 + TAIL_STRETCH * back * back)
}

/**
 * 경계를 보여 줄 고리 두 개(황도면, 앞쪽–황도 북극을 지나는 면)의 점들 (황도 좌표, AU).
 * @returns {{x,y,z}[][]}
 */
export function boundaryLoops(noseAU, segments = 128) {
  const n = NOSE_DIRECTION
  const eclipticNose = (() => {
    const length = Math.hypot(n.x, n.y) || 1
    return { x: n.x / length, y: n.y / length, z: 0 }
  })()
  const planes = [
    [eclipticNose, { x: -eclipticNose.y, y: eclipticNose.x, z: 0 }],
    [eclipticNose, { x: 0, y: 0, z: 1 }],
  ]
  return planes.map(([u, v]) => {
    const loop = []
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * 2 * Math.PI
      const d = { x: u.x * Math.cos(a) + v.x * Math.sin(a), y: u.y * Math.cos(a) + v.y * Math.sin(a), z: u.z * Math.cos(a) + v.z * Math.sin(a) }
      const r = boundaryDistance(noseAU, d)
      loop.push({ x: d.x * r, y: d.y * r, z: d.z * r })
    }
    return loop
  })
}
