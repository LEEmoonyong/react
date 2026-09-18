import { Euler, Quaternion, Vector3 } from 'three'

// 터치 기기 자유 비행 입력: 가상 조이스틱·상승/하강·부스트 버튼·화면 끌기·자이로.
// UI(TouchFlightControls)와 캔버스 끌기가 여기에 쓰고, FreeFlyControls가 프레임마다 읽는다(키보드와 합친다).

export const touchFlight = {
  /** 조이스틱: x 오른쪽, z 앞(+) — 크기 0~1 */
  stick: { x: 0, z: 0 },
  /** 상승(+1)·하강(-1) 버튼 */
  vertical: 0,
  boost: false,
  /** 쌓인 시점 회전(라디안). 끌기·자이로가 더하고 FreeFlyControls가 가져가며 0으로 비운다 */
  yaw: 0,
  pitch: 0,
  /** 고른 천체 쪽으로 방향을 돌려 달라는 요청 */
  aimRequested: false,
}

export function resetTouchFlight(state = touchFlight) {
  state.stick.x = 0
  state.stick.z = 0
  state.vertical = 0
  state.boost = false
  state.yaw = 0
  state.pitch = 0
  state.aimRequested = false
}

/** 쌓인 회전을 꺼내고 비운다 */
export function takeTouchLook(state = touchFlight) {
  const look = { yaw: state.yaw, pitch: state.pitch }
  state.yaw = 0
  state.pitch = 0
  return look
}

/**
 * 조이스틱 손잡이 변위(px) → 조이스틱 값.
 * 가운데 deadZone 비율 안은 0, 바깥은 0~1로 다시 늘리고, 반지름 밖은 1로 자른다.
 * 화면 좌표는 아래가 +y이므로 위로 밀면 앞으로(z > 0) 간다.
 * @returns {{x:number, z:number, knobX:number, knobY:number}} knob은 손잡이를 그릴 위치(반지름 안)
 */
export function joystickVector(dx, dy, radius, deadZone = 0.15) {
  const distance = Math.hypot(dx, dy)
  if (distance === 0) return { x: 0, z: 0, knobX: 0, knobY: 0 }
  const clamped = Math.min(distance, radius)
  const knobX = (dx / distance) * clamped
  const knobY = (dy / distance) * clamped
  const t = clamped / radius
  const magnitude = t <= deadZone ? 0 : (t - deadZone) / (1 - deadZone)
  // 조금만 밀면 아주 천천히 가도록 제곱 곡선 (거리 비례 속도라 끝까지 밀면 충분히 빠르다)
  const eased = magnitude * magnitude
  return { x: (dx / distance) * eased, z: (-dy / distance) * eased, knobX, knobY }
}

/** 화면 끌기(px) → 시점 회전(라디안). 화면 높이만큼 끌면 시야각만큼 돈다 */
export function dragToLook(dxPx, dyPx, viewportHeightPx, fovDeg) {
  const radiansPerPixel = (fovDeg * Math.PI) / 180 / viewportHeightPx
  // 손가락을 오른쪽으로 끌면 풍경을 끄는 것처럼 시점은 왼쪽으로 돈다
  return { yaw: dxPx * radiansPerPixel, pitch: dyPx * radiansPerPixel }
}

// ─── 자이로 ───
const Z_AXIS = new Vector3(0, 0, 1)
const SCREEN_TO_CAMERA = new Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)) // X축 −90°: 기기 뒷면이 카메라 앞쪽
const euler = new Euler()
const screenTurn = new Quaternion()

/**
 * DeviceOrientationEvent의 alpha·beta·gamma(도)와 화면 회전(도) → 기기 방향 쿼터니언.
 * three.js DeviceOrientationControls와 같은 변환.
 */
export function deviceQuaternion(alphaDeg, betaDeg, gammaDeg, screenDeg = 0, out = new Quaternion()) {
  const d = Math.PI / 180
  euler.set(betaDeg * d, alphaDeg * d, -gammaDeg * d, 'YXZ')
  out.setFromEuler(euler)
  out.multiply(SCREEN_TO_CAMERA)
  out.multiply(screenTurn.setFromAxisAngle(Z_AXIS, -screenDeg * d))
  return out
}

const inverse = new Quaternion()
const delta = new Quaternion()
const deltaEuler = new Euler()

/**
 * 두 기기 방향 사이의 회전을 카메라 기준 좌우(yaw)·위아래(pitch) 각으로 나눈다 (라디안).
 * 기기를 왼쪽으로 돌리면 yaw > 0 (카메라도 왼쪽으로 돈다).
 */
export function orientationDelta(previous, current) {
  delta.copy(inverse.copy(previous).invert()).multiply(current)
  deltaEuler.setFromQuaternion(delta, 'YXZ')
  return { yaw: deltaEuler.y, pitch: deltaEuler.x }
}

/**
 * 화면 밖에 있는 목표를 가리키는 화살표 위치.
 * @param {number} ndcX 정규화 장치 좌표(-1~1)
 * @param {number} ndcY
 * @param {boolean} behind 목표가 카메라 뒤에 있는지
 * @returns {{onScreen:boolean, x:number, y:number, angle:number}} x, y는 화면 px, angle은 화살표 방향(라디안, 0 = 오른쪽)
 */
export function targetIndicator(ndcX, ndcY, behind, width, height, margin = 40) {
  let x = ndcX
  let y = ndcY
  // 뒤에 있으면 투영이 뒤집히므로 반대 방향을 가리킨다
  if (behind) {
    x = -x
    y = -y
  }
  const onScreen = !behind && Math.abs(x) <= 1 && Math.abs(y) <= 1
  if (onScreen) return { onScreen, x: ((x + 1) / 2) * width, y: ((1 - y) / 2) * height, angle: 0 }
  const halfW = width / 2 - margin
  const halfH = height / 2 - margin
  let px = x * (width / 2)
  let py = -y * (height / 2)
  if (px === 0 && py === 0) py = halfH // 바로 뒤: 아래를 가리킨다
  const scale = Math.min(halfW / Math.abs(px || 1e-9), halfH / Math.abs(py || 1e-9))
  px *= scale
  py *= scale
  return { onScreen, x: width / 2 + px, y: height / 2 + py, angle: Math.atan2(py, px) }
}
