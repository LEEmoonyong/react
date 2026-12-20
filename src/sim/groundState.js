import { Matrix4, Quaternion } from 'three'

// 지표면 관측 모드에서 프레임마다 GroundDriver가 채우는 값. React state를 거치지 않는다.

/** 하늘에 그리는 천체 (고도·방위각을 매 프레임 계산) */
export const SKY_OBJECT_IDS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']

export const groundState = {
  /** 천구(J2000 황도 씬 좌표) → 지평 좌표 씬 회전 */
  skyQuaternion: new Quaternion(),
  /** 지평 좌표 씬에서 태양 방향 (단위 벡터) */
  sunDirection: { x: 0, y: 1, z: 0 },
  sunAltitude: 0,
  /** 지평 좌표 씬에서 달 방향과 달빛 세기 (0 = 달 없음, 1 = 보름달) */
  moonDirection: { x: 0, y: -1, z: 0 },
  moonLight: 0,
  /** 천체별 { altitude, azimuth } (대기 굴절 포함) */
  horizontal: new Map(SKY_OBJECT_IDS.map((id) => [id, { altitude: 0, azimuth: 0 }])),
}

/** 지금 시선 (GroundViewControls가 프레임마다 쓰고 HUD가 읽는다) */
export const groundView = { azimuth: 180, altitude: 25, fov: 60 }

const basis = new Matrix4()

/** skyMatrix(3×3, 행 우선)를 쿼터니언으로 옮긴다 */
export function setSkyRotation(matrix) {
  const [[a, b, c], [d, e, f], [g, h, i]] = matrix
  basis.set(a, b, c, 0, d, e, f, 0, g, h, i, 0, 0, 0, 0, 1)
  groundState.skyQuaternion.setFromRotationMatrix(basis)
}

/**
 * 태양 고도(도)로 하늘 밝기를 정한다.
 * day: 낮 하늘(0~1), twilight: 노을·박명 빛(0~1)
 */
export function skyLight(sunAltitude) {
  const smoothstep = (a, b, x) => {
    const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
    return t * t * (3 - 2 * t)
  }
  return {
    day: smoothstep(-8, 4, sunAltitude),
    twilight: smoothstep(-18, -4, sunAltitude) * (1 - smoothstep(4, 15, sunAltitude)),
  }
}

/** 달빛 세기(0~1). 위상각이 커지면 밝기가 면적보다 빨리 줄고, 지평선 아래로 지면 사라진다 */
export function moonlight(sunDirection, moonDirection) {
  const cos = sunDirection.x * moonDirection.x + sunDirection.y * moonDirection.y + sunDirection.z * moonDirection.z
  const illuminated = (1 - cos) / 2
  return illuminated ** 2.5 * Math.min(Math.max(moonDirection.y * 5 + 0.1, 0), 1)
}

/** 대기를 지나 지표에 닿는 햇빛의 색 (0~1). 해가 낮을수록 붉고 어둡다 */
export function sunlightColor(sunAltitude) {
  const s = Math.sin((Math.max(sunAltitude, -1.5) * Math.PI) / 180)
  const airMass = 1 / (Math.max(s, 0) + 0.025 * Math.exp(-11 * Math.max(s, 0)))
  const set = Math.min(Math.max((sunAltitude + 1) / 2, 0), 1)
  return [0.06, 0.13, 0.28].map((k) => Math.exp(-k * airMass) * set)
}

/** 박명과 달빛 속에서 별과 은하수가 얼마나 보이는지 (0~1). 은하수는 천문박명이 끝나갈 때에야 나타난다 */
export function starVisibility(sunAltitude, moonLight) {
  const dark = (from, to) => Math.min(Math.max((from - sunAltitude) / (from - to), 0), 1)
  return { stars: 0.2 + 0.8 * dark(-4, -12), milkyWay: dark(-10, -17) * (1 - 0.65 * moonLight) }
}

/** 해가 진 뒤 어두워지는 하늘에 눈이 익숙해지는 정도 (노출 배율) */
export const twilightExposure = (sunAltitude) => Math.exp(Math.min(Math.max(-sunAltitude, 0), 9) * 0.4)
