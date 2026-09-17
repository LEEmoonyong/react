import { AU_KM } from '../astro/constants.js'

// 물리 좌표(AU) → 씬 좌표 변환. 스케일 모드는 모두 이 파일 뒤에 둔다.
//
// real        : 1 unit = 1 AU, 반지름도 실제 비율. 우주가 얼마나 비어 있는지 보여 준다.
// educational : 거리는 제곱근으로 압축하고 반지름은 크게 키운다. 전체 구조를 한 화면에 담는다.

export const SCALE_MODES = ['educational', 'real']

export const EARTH_ORBIT_UNITS = 10 // 교육용 모드에서 지구 궤도 반지름
const EARTH_RADIUS_KM = 6371
const EARTH_RADIUS_UNITS = 0.12 // 교육용 모드에서 지구 반지름
const RADIUS_EXPONENT = 0.4 // 크기 차이를 줄여 작은 천체도 보이게 한다

/** 태양으로부터의 거리(AU) → 씬 거리 */
export function sceneDistance(distanceAU, mode) {
  return mode === 'real' ? distanceAU : EARTH_ORBIT_UNITS * Math.sqrt(distanceAU)
}

/** 천체 반지름(km) → 씬 반지름 */
export function sceneRadius(radiusKm, mode) {
  if (mode === 'real') return radiusKm / AU_KM
  return EARTH_RADIUS_UNITS * (radiusKm / EARTH_RADIUS_KM) ** RADIUS_EXPONENT
}

/**
 * 황도 좌표(AU, Z가 황도 북극) → 씬 좌표(Three.js, Y가 위).
 * 축 변환 (x, z, −y)과 거리 압축을 한 번에 한다.
 */
export function toScene(vAU, mode, out = {}) {
  const { x, y, z } = vAU
  const r = Math.hypot(x, y, z)
  const k = r > 0 ? sceneDistance(r, mode) / r : 0
  out.x = x * k
  out.y = z * k
  out.z = -y * k
  return out
}

/**
 * 모행성 중심 위성 위치(황도, AU) → 모행성 기준 씬 오프셋.
 * real        : 실제 거리 그대로.
 * educational : 행성 반지름을 크게 키웠으므로 위성 거리도 "모행성 반지름의 몇 배"를 기준으로 잡는다.
 *               씬 거리 = 모행성 씬 반지름 × √(실제 거리 / 모행성 반지름).
 *               달(60배) → 약 7.7배, 이오(5.9배) → 2.4배, 칼리스토(26배) → 5.1배로 순서를 지킨 채 압축한다.
 */
export function sceneMoonOffset(offsetAU, parentRadiusKm, mode, out = {}) {
  const { x, y, z } = offsetAU
  let k = 1
  if (mode !== 'real') {
    const r = Math.hypot(x, y, z)
    const ratio = (r * AU_KM) / parentRadiusKm
    k = r > 0 ? (sceneRadius(parentRadiusKm, mode) * Math.sqrt(ratio)) / r : 0
  }
  out.x = x * k
  out.y = z * k
  out.z = -y * k
  return out
}

/**
 * 씬 좌표 → 같은 방향의 실제 거리(AU) 벡터 (씬 축 그대로). toScene의 거리 압축을 되돌린다.
 * 교육용 스케일: r_씬 = 10·√r_AU 이므로 r_AU = (r_씬 / 10)².
 */
export function sceneToRealAU(p, mode, out = {}) {
  let k = 1
  if (mode !== 'real') {
    const r = Math.hypot(p.x, p.y, p.z)
    k = r > 0 ? (r / EARTH_ORBIT_UNITS) ** 2 / r : 0
  }
  out.x = p.x * k
  out.y = p.y * k
  out.z = p.z * k
  return out
}

/** 모드별 기본 카메라 위치 */
export const DEFAULT_VIEW = {
  educational: [0, 28, 52],
  real: [0, 45, 80],
}
