import { describe, expect, it } from 'vitest'
import { joystickVector } from '../../../input/touchFlight.js'
import { DEFAULT_VIEW, sceneRadius } from '../../../sim/scale.js'
import { flightSpeed, resolveCollision, smoothingFactor } from '../flightMath.js'

// 태블릿에서 조이스틱을 끝까지 밀어 지구로 날아가는 과정을 FreeFlyControls와 같은 계산으로 흉내 낸다.
// (조준으로 지구 쪽을 본 뒤 앞으로 미는 경우, 60 fps)

const ACCELERATION = 6
const DT = 1 / 60

function flyTo(start, center, radius, stickPx, maxSeconds) {
  const p = { ...start }
  const v = { x: 0, y: 0, z: 0 }
  const stick = joystickVector(0, -stickPx, 50)
  let insideEver = false
  for (let frame = 0; frame < maxSeconds * 60; frame++) {
    const dx = center.x - p.x
    const dy = center.y - p.y
    const dz = center.z - p.z
    const d = Math.hypot(dx, dy, dz)
    const surface = Math.max(d - radius, 0)
    if (surface < radius) return { arrived: true, seconds: frame * DT, surface, insideEver }
    const speed = flightSpeed(surface, 1, 1) * stick.z
    const k = smoothingFactor(ACCELERATION, DT)
    v.x += ((dx / d) * speed - v.x) * k
    v.y += ((dy / d) * speed - v.y) * k
    v.z += ((dz / d) * speed - v.z) * k
    p.x += v.x * DT
    p.y += v.y * DT
    p.z += v.z * DT
    resolveCollision(p, v, [{ center, radius }])
    if (Math.hypot(p.x - center.x, p.y - center.y, p.z - center.z) < radius) insideEver = true
  }
  return { arrived: false, insideEver }
}

describe('조이스틱으로 지구에 도착할 수 있다', () => {
  it('교육용 스케일: 기본 시점에서 끝까지 밀면 10초 안에 지구 표면(반지름 1배 안)에 닿고, 안으로 들어가지 않는다', () => {
    const [x, y, z] = DEFAULT_VIEW.educational
    const earth = { x: 10, y: 0, z: 0 }
    const result = flyTo({ x, y, z }, earth, sceneRadius(6371, 'educational'), 50, 20)
    expect(result.arrived).toBe(true)
    expect(result.seconds).toBeLessThan(10)
    expect(result.insideEver).toBe(false)
  })

  it('실제 스케일: 1 AU 밖에서도 15초 안에 도착한다 (거리 비례 속도)', () => {
    const earth = { x: 1, y: 0, z: 0 }
    const result = flyTo({ x: 0, y: 0.3, z: 1 }, earth, sceneRadius(6371, 'real'), 50, 30)
    expect(result.arrived).toBe(true)
    expect(result.seconds).toBeLessThan(15)
  })

  it('조금만 밀면(절반) 더 천천히 다가간다', () => {
    const earth = { x: 1, y: 0, z: 0 }
    const full = flyTo({ x: 0, y: 0.3, z: 1 }, earth, sceneRadius(6371, 'real'), 50, 60)
    const half = flyTo({ x: 0, y: 0.3, z: 1 }, earth, sceneRadius(6371, 'real'), 25, 120)
    expect(full.arrived && half.arrived).toBe(true)
    expect(half.seconds).toBeGreaterThan(3 * full.seconds)
  })
})
