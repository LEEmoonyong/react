// 혜성 꼬리의 모양 (태양 중심 J2000 황도, AU).
// - 이온 꼬리: 태양풍에 밀려 태양 반대쪽으로 곧게 뻗는다 (푸른색)
// - 먼지 꼬리: 먼지는 궤도 운동을 이어 가므로 진행 방향 뒤쪽으로 휘어진다 (노란빛)
// 길이는 태양에 가까울수록(대략 거리의 제곱에 반비례) 길어지며, 화면에서 보이도록 실제보다 조금 과장했다.

/** 이 거리(AU)보다 멀면 꼬리가 거의 생기지 않는다 */
export const TAIL_MAX_DISTANCE = 5

const unit = (v) => {
  const length = Math.hypot(v.x, v.y, v.z) || 1
  return { x: v.x / length, y: v.y / length, z: v.z / length }
}

/** 태양 거리 r(AU)에서 이온 꼬리 길이(AU). 0 ~ 0.6 */
export function tailLength(r) {
  if (r >= TAIL_MAX_DISTANCE) return 0
  const fade = 1 - r / TAIL_MAX_DISTANCE
  return Math.min(0.6, 0.35 / (r * r)) * fade
}

/**
 * @param {{x,y,z}} position 핵의 위치
 * @param {{x,y,z}} velocity 속도(방향만 쓴다)
 * @param {number} segments 꼬리를 나눌 점 개수 - 1
 * @returns {{ion: {x,y,z}[], dust: {x,y,z}[], strength: number}} strength는 0~1 밝기
 */
export function cometTail(position, velocity, segments = 12) {
  const r = Math.hypot(position.x, position.y, position.z)
  const length = tailLength(r)
  const antiSun = unit(position)
  const back = unit({ x: -velocity.x, y: -velocity.y, z: -velocity.z })
  const ion = []
  const dust = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const s = length * t
    ion.push({ x: position.x + antiSun.x * s, y: position.y + antiSun.y * s, z: position.z + antiSun.z * s })
    // 먼지 꼬리는 핵에서 멀어질수록 진행 반대 방향으로 더 휜다
    const bend = 0.6 * t
    const dir = unit({
      x: antiSun.x * (1 - bend) + back.x * bend,
      y: antiSun.y * (1 - bend) + back.y * bend,
      z: antiSun.z * (1 - bend) + back.z * bend,
    })
    const ds = s * 0.8
    dust.push({ x: position.x + dir.x * ds, y: position.y + dir.y * ds, z: position.z + dir.z * ds })
  }
  return { ion, dust, strength: length > 0 ? Math.min(1, length / 0.2) : 0 }
}
