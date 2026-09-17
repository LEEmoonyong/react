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
