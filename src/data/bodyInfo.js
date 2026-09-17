// 정보 패널에 보여 줄 고정 정보.
// 출처: NASA Planetary Fact Sheet(행성·명왕성·태양·달), NASA Solar System Exploration(왜소행성),
// JPL Planetary Satellite Physical Parameters(갈릴레이 위성). 위성의 기온은 적도 부근 평균 표면 온도의 어림값이다.
// 위성 수는 새로 발견되면 바뀌므로 2025년 기준이다.
// 거리·공전 속도·공전 주기·자전 주기·자전축 기울기는 궤도·자전 계산에서 바로 구하므로 여기 두지 않는다.
// null은 정밀한 값이 알려지지 않았거나 의미가 없는 항목이다.

import { MISSIONS } from './space/missions.js'

export const KIND_LABEL = {
  star: '항성',
  planet: '행성',
  dwarf: '왜소행성',
  moon: '위성',
  asteroid: '소행성',
  comet: '혜성',
  interstellar: '성간 천체',
  spacecraft: '탐사선',
}

export const BODY_INFO = {
  sun: {
    massKg: 1.989e30,
    densityKgM3: 1408,
    gravityMS2: 274,
    escapeKmS: 617.7,
    meanTempC: 5500,
    moons: null,
    description:
      '태양계 전체 질량의 99.86%를 차지하는 G형 주계열성입니다. 중심부의 수소 핵융합으로 빛과 열을 냅니다.',
  },
  mercury: {
    massKg: 3.3e23,
    densityKgM3: 5429,
    gravityMS2: 3.7,
    escapeKmS: 4.3,
    meanTempC: 167,
    moons: '없음',
    description:
      '태양에 가장 가까운 행성입니다. 대기가 거의 없어 낮에는 430도, 밤에는 영하 180도까지 온도가 크게 바뀝니다.',
  },
  venus: {
    massKg: 4.87e24,
    densityKgM3: 5243,
    gravityMS2: 8.9,
    escapeKmS: 10.4,
    meanTempC: 464,
    moons: '없음',
    description:
      '두꺼운 이산화탄소 대기의 온실효과로 태양계에서 가장 뜨거운 행성입니다. 다른 행성들과 반대 방향으로 아주 느리게 자전합니다.',
  },
  earth: {
    massKg: 5.97e24,
    densityKgM3: 5514,
    gravityMS2: 9.8,
    escapeKmS: 11.2,
    meanTempC: 15,
    moons: '1개 (달)',
    description:
      '표면에 액체 상태의 물이 있고 생명이 확인된 유일한 천체입니다. 자전축이 약 23.4도 기울어 계절이 생깁니다.',
  },
  mars: {
    massKg: 6.42e23,
    densityKgM3: 3934,
    gravityMS2: 3.7,
    escapeKmS: 5.0,
    meanTempC: -65,
    moons: '2개 (포보스, 데이모스)',
    description:
      '표면의 산화철 먼지 때문에 붉게 보이는 행성입니다. 태양계에서 가장 높은 화산인 올림푸스 산이 있습니다.',
  },
  jupiter: {
    massKg: 1.898e27,
    densityKgM3: 1326,
    gravityMS2: 23.1,
    escapeKmS: 59.5,
    meanTempC: -110,
    moons: '95개 이상',
    description:
      '태양계에서 가장 큰 가스 행성입니다. 지구보다 큰 폭풍인 대적점이 수백 년째 이어지고 있습니다.',
  },
  saturn: {
    massKg: 5.68e26,
    densityKgM3: 687,
    gravityMS2: 9.0,
    escapeKmS: 35.5,
    meanTempC: -140,
    moons: '274개',
    description:
      '얼음과 암석 조각으로 이루어진 넓은 고리를 가진 행성입니다. 평균 밀도가 물보다 작습니다.',
  },
  uranus: {
    massKg: 8.68e25,
    densityKgM3: 1270,
    gravityMS2: 8.7,
    escapeKmS: 21.3,
    meanTempC: -195,
    moons: '29개',
    description:
      '자전축이 약 98도 기울어져 거의 옆으로 누운 채 공전하는 얼음 거인입니다. 극지방은 42년씩 낮과 밤이 이어집니다.',
  },
  neptune: {
    massKg: 1.02e26,
    densityKgM3: 1638,
    gravityMS2: 11.0,
    escapeKmS: 23.5,
    meanTempC: -200,
    moons: '16개',
    description:
      '태양계에서 바람이 가장 강한 행성입니다. 천왕성 궤도의 어긋남을 수학으로 계산해 위치를 예측한 뒤 발견했습니다.',
  },
  ceres: {
    massKg: 9.38e20,
    densityKgM3: 2162,
    gravityMS2: 0.28,
    escapeKmS: 0.51,
    meanTempC: -105,
    moons: '없음',
    description:
      '화성과 목성 사이 소행성대에서 가장 큰 천체이자 그 안의 유일한 왜소행성입니다. 2015년부터 돈(Dawn) 탐사선이 관측했습니다.',
  },
  pluto: {
    massKg: 1.3e22,
    densityKgM3: 1854,
    gravityMS2: 0.62,
    escapeKmS: 1.2,
    meanTempC: -225,
    moons: '5개 (카론 등)',
    description:
      '2006년 행성에서 왜소행성으로 분류가 바뀐 카이퍼 벨트 천체입니다. 2015년 뉴호라이즌스 탐사선이 근접 관측했습니다.',
  },
  eris: {
    massKg: 1.66e22,
    densityKgM3: 2430,
    gravityMS2: 0.82,
    escapeKmS: 1.38,
    meanTempC: -231,
    moons: '1개 (디스노미아)',
    description:
      '명왕성과 크기가 비슷한 왜소행성입니다. 에리스의 발견이 계기가 되어 2006년 행성의 정의가 새로 만들어졌습니다.',
  },
  haumea: {
    massKg: 4.0e21,
    densityKgM3: null,
    gravityMS2: null,
    escapeKmS: null,
    meanTempC: -241,
    moons: '2개',
    description:
      '약 4시간마다 한 바퀴 도는 빠른 자전 때문에 럭비공처럼 길쭉한 모양을 한 왜소행성입니다. 고리가 있습니다.',
  },
  makemake: {
    massKg: 3.1e21,
    densityKgM3: null,
    gravityMS2: null,
    escapeKmS: null,
    meanTempC: -239,
    moons: '1개',
    description: '카이퍼 벨트에서 명왕성 다음으로 밝게 보이는 왜소행성입니다. 표면이 메테인 얼음으로 덮여 있습니다.',
  },
  vesta: {
    massKg: 2.59e20,
    densityKgM3: 3456,
    gravityMS2: 0.25,
    escapeKmS: 0.36,
    meanTempC: null,
    moons: null,
    description:
      '소행성대에서 두 번째로 무거운 천체로, 맨눈으로 볼 수 있는 유일한 소행성입니다. 2011–2012년 돈(Dawn) 탐사선이 궤도를 돌며 관측했습니다.',
  },
  pallas: {
    massKg: 2.04e20,
    densityKgM3: 2890,
    gravityMS2: null,
    escapeKmS: null,
    meanTempC: null,
    moons: null,
    description: '1802년 두 번째로 발견된 소행성입니다. 궤도가 약 35° 기울어져 있어 탐사선이 찾아가기 어렵습니다.',
  },
  eros: {
    massKg: 6.687e15,
    densityKgM3: 2670,
    gravityMS2: null,
    escapeKmS: null,
    meanTempC: null,
    moons: null,
    description:
      '지구 근처를 지나는 길쭉한 소행성입니다. 2001년 니어 슈메이커(NEAR Shoemaker) 탐사선이 처음으로 소행성 표면에 내려앉았습니다.',
  },
  bennu: {
    massKg: 7.329e10,
    densityKgM3: 1190,
    gravityMS2: null,
    escapeKmS: null,
    meanTempC: null,
    moons: null,
    description:
      '탄소가 풍부한 지름 약 500 m의 근지구 소행성입니다. 오시리스-렉스(OSIRIS-REx) 탐사선이 2020년 표면 시료를 채취해 2023년 지구로 가져왔습니다.',
  },
  halley: {
    massKg: 2.2e14,
    densityKgM3: 600,
    gravityMS2: null,
    escapeKmS: null,
    meanTempC: null,
    moons: null,
    description:
      '약 76년마다 태양에 다가오는 가장 유명한 주기 혜성입니다. 1986년에 태양에 가장 가까웠고 다음은 2061년입니다. 행성과 반대 방향으로 공전합니다.',
  },
  churyumov: {
    massKg: 1.0e13,
    densityKgM3: 533,
    gravityMS2: null,
    escapeKmS: null,
    meanTempC: null,
    moons: null,
    description:
      '로제타 탐사선이 2014년부터 2년 동안 곁을 돌며 관측하고, 착륙선 필레를 표면에 내려보낸 혜성입니다. 오리 모양의 핵을 가졌습니다.',
  },
  oumuamua: {
    massKg: null,
    densityKgM3: null,
    gravityMS2: null,
    escapeKmS: null,
    meanTempC: null,
    moons: null,
    description:
      '2017년 발견된, 태양계 밖에서 날아온 것으로 확인된 첫 천체입니다. 태양을 한 번 스쳐 지나가는 쌍곡선 궤도라 다시 돌아오지 않습니다.',
  },
  moon: {
    massKg: 7.346e22,
    densityKgM3: 3344,
    gravityMS2: 1.62,
    escapeKmS: 2.38,
    meanTempC: null, // 낮 약 120°C, 밤 약 -170°C로 차이가 커서 평균을 따로 두지 않는다
    moons: null,
    description:
      '지구의 하나뿐인 자연 위성입니다. 자전 주기와 공전 주기가 같아(조석 고정) 늘 같은 면이 지구를 향하고, 태양빛을 받는 면이 달라지며 위상이 바뀝니다.',
  },
  io: {
    massKg: 8.932e22,
    densityKgM3: 3528,
    gravityMS2: 1.79,
    escapeKmS: 2.56,
    meanTempC: -143,
    moons: null,
    description:
      '태양계에서 화산 활동이 가장 활발한 천체입니다. 목성과 다른 위성의 인력이 내부를 주물러 생기는 열(조석 가열)로 400개가 넘는 화산이 분출합니다.',
  },
  europa: {
    massKg: 4.8e22,
    densityKgM3: 3013,
    gravityMS2: 1.31,
    escapeKmS: 2.03,
    meanTempC: -171,
    moons: null,
    description:
      '얼음 표면 아래에 지구보다 많은 물을 담은 바다가 있을 것으로 보이는 위성입니다. 생명체가 살 수 있는 환경인지 유로파 클리퍼 탐사선이 조사할 예정입니다.',
  },
  ganymede: {
    massKg: 1.4819e23,
    densityKgM3: 1936,
    gravityMS2: 1.43,
    escapeKmS: 2.74,
    meanTempC: -163,
    moons: null,
    description:
      '태양계에서 가장 큰 위성으로 행성인 수성보다도 큽니다. 스스로 자기장을 만드는 유일한 위성입니다.',
  },
  callisto: {
    massKg: 1.0759e23,
    densityKgM3: 1834,
    gravityMS2: 1.24,
    escapeKmS: 2.44,
    meanTempC: -139,
    moons: null,
    description:
      '태양계에서 크레이터가 가장 빽빽한 천체 중 하나입니다. 지질 활동이 거의 없어 약 40억 년 전 표면이 그대로 남아 있습니다.',
  },
  // 탐사선은 임무 정보(space/missions.js)에서 가져온다
  ...Object.fromEntries(
    Object.entries(MISSIONS).map(([id, mission]) => [
      id,
      {
        massKg: mission.launchMassKg,
        densityKgM3: null,
        gravityMS2: null,
        escapeKmS: null,
        meanTempC: null,
        moons: null,
        description: mission.description,
      },
    ]),
  ),
}
