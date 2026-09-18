import { Quaternion } from 'three'
import { describe, expect, it } from 'vitest'
import {
  deviceQuaternion,
  dragToLook,
  joystickVector,
  orientationDelta,
  resetTouchFlight,
  takeTouchLook,
  targetIndicator,
  touchFlight,
} from '../touchFlight.js'

describe('가상 조이스틱', () => {
  it('가운데 근처는 멈춤, 끝까지 위로 밀면 앞으로 1', () => {
    expect(joystickVector(3, -3, 60)).toMatchObject({ x: 0, z: 0 })
    const full = joystickVector(0, -60, 60)
    expect(full.z).toBeCloseTo(1, 10)
    expect(full.x).toBeCloseTo(0, 10)
  })

  it('반지름 밖으로 끌어도 손잡이는 테두리에 머물고 값은 1을 넘지 않는다', () => {
    const v = joystickVector(300, 400, 60)
    expect(Math.hypot(v.knobX, v.knobY)).toBeCloseTo(60, 10)
    expect(Math.hypot(v.x, v.z)).toBeCloseTo(1, 10)
    expect(v.z).toBeLessThan(0) // 아래로 끌면 뒤로
  })

  it('조금 밀면 천천히 (제곱 곡선), 오른쪽으로 밀면 x > 0', () => {
    const half = joystickVector(30, 0, 60)
    expect(half.x).toBeGreaterThan(0)
    expect(half.x).toBeLessThan(0.25)
  })
})

describe('화면 끌기와 쌓인 회전', () => {
  it('화면 높이만큼 끌면 시야각만큼 돈다', () => {
    const look = dragToLook(0, 760, 760, 50)
    expect(look.pitch).toBeCloseTo((50 * Math.PI) / 180, 10)
  })

  it('쌓인 회전을 꺼내면 비워진다', () => {
    resetTouchFlight()
    touchFlight.yaw = 0.2
    touchFlight.pitch = -0.1
    expect(takeTouchLook()).toEqual({ yaw: 0.2, pitch: -0.1 })
    expect(takeTouchLook()).toEqual({ yaw: 0, pitch: 0 })
  })
})

describe('자이로', () => {
  const angle = (q1, q2) => 2 * Math.acos(Math.min(1, Math.abs(q1.dot(q2))))

  it('기기를 세워 든 자세(beta 90°)에서 카메라는 수평(북쪽 기준)을 본다', () => {
    const q = deviceQuaternion(0, 90, 0, 0)
    // 카메라 앞쪽(−Z)을 월드로 돌리면 수평
    const forward = { x: 0, y: 0, z: -1 }
    const v = new Quaternion(forward.x, forward.y, forward.z, 0)
    const rotated = q.clone().multiply(v).multiply(q.clone().invert())
    expect(Math.abs(rotated.y)).toBeLessThan(1e-9)
  })

  it('세운 기기를 왼쪽으로 30° 돌리면(alpha +30) yaw +30°, 위로 10° 들면 pitch +10°', () => {
    const base = deviceQuaternion(0, 90, 0, 0)
    const left = orientationDelta(base, deviceQuaternion(30, 90, 0, 0))
    expect(left.yaw).toBeCloseTo((30 * Math.PI) / 180, 6)
    expect(left.pitch).toBeCloseTo(0, 6)
    const up = orientationDelta(base, deviceQuaternion(0, 100, 0, 0))
    expect(up.pitch).toBeCloseTo((10 * Math.PI) / 180, 6)
    expect(up.yaw).toBeCloseTo(0, 6)
  })

  it('화면을 가로로 돌려도(90°) 같은 자세는 같은 방향이다', () => {
    const portrait = deviceQuaternion(0, 90, 0, 0)
    expect(angle(portrait, deviceQuaternion(0, 90, 0, 0))).toBeCloseTo(0, 6)
    // 가로 모드에서는 화면 회전만큼 카메라가 돈다
    expect(angle(portrait, deviceQuaternion(0, 90, 0, 90))).toBeCloseTo(Math.PI / 2, 6)
  })
})

describe('목표 표시', () => {
  it('화면 안의 목표는 그 자리에', () => {
    expect(targetIndicator(0, 0, false, 1000, 800)).toMatchObject({ onScreen: true, x: 500, y: 400 })
  })

  it('화면 밖 오른쪽 목표는 오른쪽 가장자리 화살표', () => {
    const t = targetIndicator(3, 0, false, 1000, 800, 40)
    expect(t.onScreen).toBe(false)
    expect(t.x).toBeCloseTo(960, 6)
    expect(t.y).toBeCloseTo(400, 6)
    expect(t.angle).toBeCloseTo(0, 6)
  })

  it('뒤에 있는 목표는 투영의 반대쪽을 가리킨다', () => {
    const t = targetIndicator(0.2, 0, true, 1000, 800, 40)
    expect(t.onScreen).toBe(false)
    expect(t.x).toBeLessThan(500)
  })
})
