// 탑재량이 현실적인지 견줘 볼 기준: 실제로 그곳에 간 장비의 무게와 실제 로켓의 크기

/** 목적지마다 지금까지 보낸 대표적인 장비 (약, kg). 탐사선 전체가 아니라 싣고 간 장비나 착륙선의 무게 */
export const REAL_PAYLOADS = {
  moon: { name: '아폴로 달 착륙선', mass: 4900 },
  mars: { name: '퍼서비어런스 로버', mass: 1025 },
  venus: { name: '베네라 13호 착륙선', mass: 760 },
  mercury: { name: '메신저의 관측 장비', mass: 50 },
  ceres: { name: '던의 관측 장비', mass: 45 },
  jupiter: { name: '갈릴레오의 관측 장비와 대기 탐사구', mass: 460 },
  saturn: { name: '카시니의 관측 장비와 하위헌스', mass: 690 },
  uranus: { name: '보이저 2호의 관측 장비', mass: 105 },
  neptune: { name: '보이저 2호의 관측 장비', mass: 105 },
  pluto: { name: '뉴호라이즌스의 관측 장비', mass: 30 },
}

/** 이륙 무게 (톤) */
const REAL_ROCKETS = [
  { name: '누리호', mass: 200 },
  { name: '팰컨 9', mass: 549 },
  { name: '팰컨 헤비', mass: 1420 },
  { name: '새턴 V', mass: 2900 },
  { name: '스타십', mass: 5000 },
]

/** 이보다 무거운 로켓이 필요하면 무리한 계획으로 본다 (톤). 새턴 V보다 큰 로켓 */
const HUGE_ROCKET = 3000
/** 실제로 보낸 장비보다 이만큼 넘게 무거우면 무리한 계획으로 본다 */
const HUGE_RATIO = 10

/** 이륙 무게(톤)가 어느 로켓과 비슷한지 */
export function rocketClass(tons) {
  if (tons < REAL_ROCKETS[0].mass * 0.6) return '누리호보다 작은 로켓'
  const closest = REAL_ROCKETS.reduce((a, b) => (Math.abs(Math.log(b.mass / tons)) < Math.abs(Math.log(a.mass / tons)) ? b : a))
  return `${closest.name}급 로켓`
}

/** @returns {{ real, ratio, tons, rocket, heavy, reason }} heavy면 계산으로는 되지만 현실에서는 무리한 무게 */
export function payloadAdvice(destinationId, payload, liftoffMass) {
  const real = REAL_PAYLOADS[destinationId]
  const ratio = payload / real.mass
  const tons = liftoffMass / 1000
  const times = `실제로 보낸 장비의 ${Math.round(ratio)}배`
  const bigger = '달에 사람을 보낸 새턴 V보다 큰 로켓이 필요합니다'
  const tooMuch = ratio >= HUGE_RATIO
  const tooBig = tons >= HUGE_ROCKET
  const reason = tooMuch && tooBig ? `${times}이고, ${bigger}` : tooMuch ? `${times}입니다` : tooBig ? bigger : ''
  return { real, ratio, tons, rocket: rocketClass(tons), heavy: tooMuch || tooBig, reason }
}
