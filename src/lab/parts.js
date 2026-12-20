import { GM_EARTH_KM3_S2, GM_MOON_KM3_S2, GM_JUPITER_KM3_S2 } from '../astro/constants.js'

// 우주선 부품과 목적지 자료. 엔진 값은 제작사·우주 기관이 공개한 수치를 반올림한 근사값이다.
// fail은 한 번 연소할 때의 고장 확률로, 실제 비행 기록의 경향을 본떠 게임에 맞게 정했다.
// 추력 kN, 비추력 초, 무게 kg, 지름 m, 밀도 t/m³.

export const FUELS = {
  kerosene: { name: '케로신 + 액체산소', short: '케로신', density: 1.03, tank: 0.045 },
  methane: { name: '메탄 + 액체산소', short: '메탄', density: 0.82, tank: 0.05 },
  hydrogen: { name: '액체수소 + 액체산소', short: '액체수소', density: 0.36, tank: 0.1 },
}

export const ENGINES = {
  kre075: { name: 'KRE-075', maker: '누리호 1단', fuel: 'kerosene', thrustSL: 650, thrustVac: 735, ispSL: 262, ispVac: 299, mass: 930, diameter: 1.5, fail: 0.004, note: '한국이 개발한 75톤급 엔진. 여러 개를 묶어 쓴다.' },
  merlin: { name: '멀린 1D', maker: '팰컨 9 1단', fuel: 'kerosene', thrustSL: 845, thrustVac: 914, ispSL: 282, ispVac: 311, mass: 470, diameter: 0.92, fail: 0.0015, note: '가볍고 믿을 만하다. 7개 이상 묶으면 하나가 꺼져도 날 수 있다.' },
  raptor: { name: '랩터 2', maker: '스타십 1단', fuel: 'methane', thrustSL: 2256, thrustVac: 2400, ispSL: 327, ispVac: 347, mass: 1630, diameter: 1.3, fail: 0.007, note: '작은 크기에 큰 힘. 아직 새 엔진이라 고장이 잦은 편이다.' },
  rs25: { name: 'RS-25', maker: '우주왕복선', fuel: 'hydrogen', thrustSL: 1860, thrustVac: 2279, ispSL: 366, ispVac: 452, mass: 3177, diameter: 2.4, fail: 0.002, note: '효율이 가장 높지만 무겁고, 수소 탱크가 아주 커진다.' },
  f1: { name: 'F-1', maker: '새턴 V 1단', fuel: 'kerosene', thrustSL: 6770, thrustVac: 7770, ispSL: 263, ispVac: 304, mass: 8400, diameter: 3.7, fail: 0.004, note: '사람을 달에 보낸 괴물 엔진. 힘은 최고, 효율은 낮다.' },
  merlinVac: { name: '멀린 진공형', maker: '팰컨 9 2단', fuel: 'kerosene', upper: true, thrustVac: 981, ispVac: 348, mass: 550, diameter: 3, fail: 0.002, note: '힘과 믿음직함의 균형이 좋은 윗단 엔진.' },
  raptorVac: { name: '랩터 진공형', maker: '스타십 2단', fuel: 'methane', upper: true, thrustVac: 2530, ispVac: 370, mass: 1800, diameter: 2.3, fail: 0.008, note: '무거운 윗단을 밀 수 있는 큰 힘.' },
  rl10: { name: 'RL10', maker: '센타우르', fuel: 'hydrogen', upper: true, thrustVac: 106, ispVac: 450, mass: 190, diameter: 1.5, fail: 0.003, note: '보이저와 뉴호라이즌스를 보낸 고효율 엔진. 힘은 약하다.' },
  j2: { name: 'J-2', maker: '새턴 V 2·3단', fuel: 'hydrogen', upper: true, thrustVac: 1033, ispVac: 421, mass: 1788, diameter: 2, fail: 0.005, note: '수소 엔진 중 힘이 세서 큰 윗단에 어울린다.' },
  kre007: { name: 'KRE-007', maker: '누리호 3단', fuel: 'kerosene', upper: true, thrustVac: 69, ispVac: 325, mass: 160, diameter: 1.3, fail: 0.004, note: '작은 3단에 알맞은 7톤급 엔진.' },
}

export const FIRST_STAGE_ENGINES = Object.keys(ENGINES).filter((id) => !ENGINES[id].upper)
export const UPPER_STAGE_ENGINES = Object.keys(ENGINES).filter((id) => ENGINES[id].upper)

/** 고체 보조 로켓: 1단과 함께 타다가 먼저 떨어진다 */
export const BOOSTERS = {
  none: { name: '없음', counts: [0] },
  small: { name: '소형 고체', thrust: 2060, isp: 280, prop: 48, dry: 5.4, diameter: 1.6, length: 20, fail: 0.002, counts: [2, 4, 6] },
  large: { name: '대형 고체', thrust: 14600, isp: 268, prop: 630, dry: 98, diameter: 3.7, length: 54, fail: 0.004, counts: [2, 4] },
}

/** 몸체 소재. mass: 탱크 무게 배율, strain: 공기 압력에 부서질 위험 배율, heat: 태양 가까이에서의 위험 배율 */
export const MATERIALS = {
  aluminum: { name: '알루미늄-리튬 합금', mass: 1, strain: 1, heat: 1, color: '#c9ced6', metal: 0.75, note: '가볍고 무난하다. 대부분의 로켓이 쓴다.' },
  carbon: { name: '탄소섬유 복합재', mass: 0.8, strain: 1.8, heat: 0.8, color: '#33363c', metal: 0.2, note: '가장 가볍지만 충격과 극저온에 약하다.' },
  steel: { name: '스테인리스강', mass: 1.3, strain: 0.5, heat: 0.5, color: '#b7bcc2', metal: 0.95, note: '무겁지만 튼튼하고 열에 강하다.' },
  titanium: { name: '티타늄 합금', mass: 1.12, strain: 0.6, heat: 0.35, color: '#9a958c', metal: 0.85, note: '튼튼하고 열에 강하다. 무게는 중간.' },
}

/** 탐사선 엔진. ion은 약한 힘을 오래 내는 방식이라 착륙할 수 없다 */
export const CRAFT_ENGINES = {
  mono: { name: '단일 추진제', isp: 228, mass: 12, tank: 0.12, fail: 0.004, note: '가장 단순하고 믿을 만하다. 연료를 많이 쓴다.' },
  biprop: { name: '이원 추진제', isp: 320, mass: 35, tank: 0.1, fail: 0.008, note: '카시니, 아폴로가 쓴 방식. 어디에나 무난하다.' },
  nuclear: { name: '핵열 추진 (실험)', isp: 900, mass: 2200, tank: 0.35, fail: 0.05, note: '효율이 3배지만 아주 무겁고 실제 비행 기록이 없다.' },
  ion: { name: '이온 엔진', isp: 4100, mass: 180, tank: 0.1, fail: 0.015, thrustN: 0.71, note: '연료를 거의 안 쓰지만 힘이 종이 몇 장 무게뿐이라 착륙은 못 한다.' },
}

/** 전력. solar: 1 AU에서의 전력 W (거리 제곱에 반비례) */
export const POWERS = {
  solarSmall: { name: '태양 전지 10 m²', mass: 45, solar: 3150, note: '지구·금성·화성 부근에 알맞다.' },
  solarLarge: { name: '태양 전지 40 m²', mass: 190, solar: 12600, note: '소행성대와 목성까지 버틴다.' },
  rtg: { name: '원자력 전지 2기', mass: 115, fixed: 580, note: '햇빛이 없어도 된다. 토성 너머는 사실상 필수.' },
  rtgLarge: { name: '원자력 전지 6기', mass: 345, fixed: 1740, note: '무거운 탐사선이나 먼 곳의 이온 엔진까지 감당한다.' },
}

/** 방호. fraction: 탐사선 무게에 더해지는 비율 */
export const SHIELDS = {
  none: { name: '없음', fraction: 0, impact: 1, radiation: 1, note: '가볍지만 먼지 하나에도 위험하다.' },
  whipple: { name: '휘플 방호판', fraction: 0.06, impact: 0.3, radiation: 0.5, note: '얇은 판을 겹쳐 부딪힌 알갱이를 흩어 버린다.' },
  heavy: { name: '강화 방호', fraction: 0.16, impact: 0.12, radiation: 0.15, note: '목성의 방사선대에서도 버티는 두꺼운 장갑.' },
}

/** 열 차폐막. limit: 버틸 수 있는 열 W/cm² */
export const HEAT_SHIELDS = {
  none: { name: '없음', fraction: 0, limit: 8 },
  tile: { name: '실리카 타일', fraction: 0.09, limit: 90 },
  ablator: { name: '탄소 삭마재', fraction: 0.15, limit: 1200 },
}

/** 착륙 방식. limit: 견딜 수 있는 착지 속도 m/s */
export const LANDINGS = {
  propulsive: { name: '역추진', chute: false, retro: true, mass: 0.06, limit: 4, terrain: 0.03, note: '엔진으로 속도를 줄인다. 공기가 없는 곳의 유일한 방법.' },
  chute: { name: '낙하산', chute: true, retro: false, mass: 0.05, limit: 10, terrain: 0.03, note: '공기가 짙은 금성에 알맞다.' },
  airbag: { name: '낙하산 + 에어백', chute: true, retro: false, mass: 0.12, limit: 25, brake: 15, terrain: 0.025, note: '작은 화성 탐사선용. 통통 튀며 멈춘다.' },
  chuteRetro: { name: '낙하산 + 역추진', chute: true, retro: true, mass: 0.09, limit: 4, terrain: 0.025, note: '화성 바이킹·인사이트 방식. 무거워도 된다.' },
  skycrane: { name: '스카이크레인', chute: true, retro: true, mass: 0.2, limit: 4, terrain: 0.01, note: '공중에 떠서 줄로 내린다. 무겁지만 가장 안전하다.' },
}

/** 발사장. minInclination: 안전 구역과 위도 때문에 만들 수 있는 가장 작은 궤도 경사(도) */
export const LAUNCH_SITES = {
  naro: { name: '나로우주센터', country: '한국', latitude: 34.43, longitude: 127.54, minInclination: 80, note: '동쪽에 일본이 있어 남쪽으로만 쏜다. 지구 자전의 도움을 거의 못 받는다.' },
  kennedy: { name: '케네디 우주센터', country: '미국', latitude: 28.57, longitude: -80.65, minInclination: 28.5, note: '동쪽 바다로 쏠 수 있다. 아폴로가 떠난 곳.' },
  kourou: { name: '기아나 우주센터', country: '프랑스령 기아나', latitude: 5.24, longitude: -52.77, minInclination: 5.2, note: '적도 가까이라 지구 자전의 도움을 가장 많이 받는다.' },
  starbase: { name: '스타베이스', country: '미국', latitude: 25.997, longitude: -97.157, minInclination: 26, note: '텍사스 남쪽 끝, 스타십 발사장.' },
  baikonur: { name: '바이코누르', country: '카자흐스탄', latitude: 45.92, longitude: 63.34, minInclination: 51.6, note: '인류 최초의 인공위성과 우주인이 떠난 곳.' },
  tanegashima: { name: '다네가시마', country: '일본', latitude: 30.4, longitude: 130.97, minInclination: 30.4, note: '바닷가 절벽 위의 발사장.' },
  sriharikota: { name: '사티시 다완', country: '인도', latitude: 13.72, longitude: 80.23, minInclination: 17.8, note: '인도의 달·화성 탐사선이 떠난 곳.' },
}

/**
 * 목적지. gm km³/s², radius km, atmosphere: {density kg/m³, scaleHeight km, k: 열 계산 상수}
 * tof: 고를 수 있는 비행 기간(일) [최소, 최대], window: 발사 기회를 찾아볼 기간(일)
 * periapsis·apoapsis: 궤도 진입 때 가장 가까운·먼 거리(반지름의 배수), sunAU: 태양까지 평균 거리
 */
export const DESTINATIONS = {
  moon: { name: '달', gm: GM_MOON_KM3_S2, radius: 1737.4, gravity: 1.62, sunAU: 1, tof: [2.5, 6], step: 0.1, window: 30, periapsis: 1.06, apoapsis: 3, missions: ['land', 'orbit', 'flyby'], level: 1, note: '3~5일 거리. 공기가 없어 역추진으로 내려야 한다.' },
  mars: { name: '화성', gm: 42_828.37, radius: 3389.5, gravity: 3.71, sunAU: 1.52, atmosphere: { density: 0.02, scaleHeight: 11.1, k: 1.9e-4 }, tof: [120, 420], step: 5, window: 800, periapsis: 1.1, apoapsis: 8, missions: ['land', 'orbit', 'flyby'], level: 2, note: '발사 기회가 26개월마다 온다. 공기가 얇아 착륙이 까다롭다.' },
  venus: { name: '금성', gm: 324_858.59, radius: 6051.8, gravity: 8.87, sunAU: 0.72, atmosphere: { density: 65, scaleHeight: 15.9, k: 1.9e-4 }, tof: [80, 240], step: 4, window: 600, periapsis: 1.08, apoapsis: 8, missions: ['land', 'orbit', 'flyby'], level: 2, note: '짙은 대기 덕분에 낙하산만으로 내려앉지만 뜨겁게 진입한다.' },
  mercury: { name: '수성', gm: 22_031.87, radius: 2439.7, gravity: 3.7, sunAU: 0.39, tof: [60, 220], step: 4, window: 360, periapsis: 1.1, apoapsis: 6, missions: ['orbit', 'flyby'], level: 4, note: '태양이 끌어당겨 아주 빠르게 도착한다. 멈추는 데 연료가 많이 든다.' },
  ceres: { name: '세레스', gm: 62.63, radius: 469.7, gravity: 0.28, sunAU: 2.77, tof: [250, 800], step: 10, window: 500, periapsis: 1.3, apoapsis: 4, missions: ['land', 'orbit', 'flyby'], level: 3, note: '소행성대 한가운데의 왜소행성. 파편을 조심해야 한다.' },
  jupiter: { name: '목성', gm: GM_JUPITER_KM3_S2, radius: 69_911, gravity: 24.8, sunAU: 5.2, tof: [450, 1300], step: 20, window: 420, periapsis: 1.5, apoapsis: 60, missions: ['orbit', 'flyby'], level: 3, radiation: 0.14, note: '강한 방사선이 전자 장비를 망가뜨린다.' },
  saturn: { name: '토성', gm: 37_931_206, radius: 58_232, gravity: 10.4, sunAU: 9.55, tof: [900, 2800], step: 40, window: 400, periapsis: 2.6, apoapsis: 60, missions: ['orbit', 'flyby'], level: 4, note: '햇빛이 지구의 1%. 고리 바깥을 지나 궤도에 들어간다.' },
  uranus: { name: '천왕성', gm: 5_793_951, radius: 25_362, gravity: 8.9, sunAU: 19.2, tof: [2200, 6500], step: 100, window: 400, periapsis: 1.6, apoapsis: 60, missions: ['orbit', 'flyby'], level: 5, note: '지금까지 보이저 2호만 다녀갔다.' },
  neptune: { name: '해왕성', gm: 6_835_100, radius: 24_622, gravity: 11.2, sunAU: 30.1, tof: [3200, 11000], step: 150, window: 400, periapsis: 1.6, apoapsis: 60, missions: ['orbit', 'flyby'], level: 5, note: '10년이 넘는 여행. 장비가 오래 버텨야 한다.' },
  pluto: { name: '명왕성', gm: 869.6, radius: 1188.3, gravity: 0.62, sunAU: 36, tof: [3200, 12000], step: 150, window: 400, periapsis: 1.5, apoapsis: 10, missions: ['flyby'], level: 5, note: '뉴호라이즌스는 9년 반 만에 스쳐 지나갔다.' },
}

/** 목적지에서 고를 수 없는 임무와 그 까닭 */
const NO_GROUND = '단단한 땅이 없다. 기체 속으로 가라앉다가 압력과 열에 부서진다.'
export const MISSION_LIMITS = {
  mercury: { land: '아주 빠르게 도착하는데 낙하산을 펼 공기가 거의 없다. 아직 무사히 착륙한 탐사선이 없다.' },
  jupiter: { land: NO_GROUND },
  saturn: { land: NO_GROUND },
  uranus: { land: NO_GROUND },
  neptune: { land: NO_GROUND },
  pluto: {
    orbit: '멀어서 아주 빠르게 가야 하는데, 중력이 약해 붙잡아 주지 못한다.',
    land: '궤도에 들 만큼도 속도를 줄이기 어려워 내려앉을 수 없다.',
  },
}

export const MISSION_TYPES = {
  flyby: { name: '근접 통과', verb: '옆을 스쳐 지나며 관측', note: '멈추지 않아 연료가 가장 적게 든다.' },
  orbit: { name: '궤도 진입', verb: '궤도에 진입', note: '도착해서 속도를 줄여 주위를 돈다.' },
  land: { name: '착륙', verb: '표면에 착륙', note: '표면에 내린다. 가장 어렵다.' },
}

export const EARTH = { gm: GM_EARTH_KM3_S2, radius: 6371, parkingRadius: 6571 }
