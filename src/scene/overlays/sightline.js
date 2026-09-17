import { heliocentricPosition } from '../../astro/ephemeris.js'
import { utToTT } from '../../astro/time.js'
import { sceneDistance, toScene } from '../../sim/scale.js'

// 역행 설명용 시선: 관측 천체(지구)에서 대상(화성)을 바라보는 방향.
// 밤하늘(천구)은 관측자를 중심으로 하므로, 지구를 중심으로 한 "하늘 원" 위에 그 방향을 찍는다.
// 원 위에 남는 자취가 별 사이에서 행성이 움직이는 모습이고, 지구가 움직이면 원도 함께 움직인다.

/** 하늘 원 반지름 */
export function skyRadius(scaleMode) {
  return sceneDistance(2.5, scaleMode)
}

/**
 * 기간 동안 하루 간격으로, 관측 천체 기준 하늘 원 위의 점(상대 좌표)을 미리 계산한다.
 * @returns {{jds: Float64Array, positions: Float32Array}} jds는 UT, positions는 관측 천체에서의 상대 위치
 */
export function sightlineTrail({ from, to, startJdUT, endJdUT }, scaleMode, stepDays = 1) {
  const count = Math.max(2, Math.floor((endJdUT - startJdUT) / stepDays) + 1)
  const jds = new Float64Array(count)
  const positions = new Float32Array(count * 3)
  const radius = skyRadius(scaleMode)
  const a = {}
  const b = {}
  for (let i = 0; i < count; i++) {
    const jdUT = startJdUT + i * stepDays
    const jdTT = utToTT(jdUT)
    // 화면에 그린 두 천체를 잇는 방향을 쓴다. 시선이 화면의 화성을 정확히 지나가게 하려는 것이다.
    // 교육용 스케일은 거리를 압축해 방향이 실제와 조금 달라지므로, 역행 기간도 며칠 어긋날 수 있다.
    const p = toScene(heliocentricPosition(from, jdTT), scaleMode, a)
    const q = toScene(heliocentricPosition(to, jdTT), scaleMode, b)
    const d = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z }
    const length = Math.hypot(d.x, d.y, d.z) || 1
    jds[i] = jdUT
    positions[i * 3] = (d.x / length) * radius
    positions[i * 3 + 1] = (d.y / length) * radius
    positions[i * 3 + 2] = (d.z / length) * radius
  }
  return { jds, positions }
}

/** jds 중 jdUT 이하인 개수 (그만큼만 그린다) */
export function countUntil(jds, jdUT) {
  let lo = 0
  let hi = jds.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (jds[mid] <= jdUT) lo = mid + 1
    else hi = mid
  }
  return lo
}
