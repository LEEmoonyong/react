import { OBLIQUITY_J2000_DEG } from '../astro/constants.js'

// astronomy-engine의 RotationAxis가 지원하지 않는 천체의 자전 모델 (IAU WGCCRE 형식).
// ra0, dec0: J2000 자전축 북극의 적경·적위(도)
// ra1, dec1: 율리우스 세기당 변화(도, 생략하면 0)
// W0: J2000 기준 본초자오선 각(도), Wdot: 하루 동안 도는 각(도/일, 음수면 역자전)

// 자전축 방향이 알려지지 않은 천체는 황도 북극(적경 270도)으로 둔다
const ECLIPTIC_NORTH = { ra0: 270, dec0: 90 - OBLIQUITY_J2000_DEG }

export const ROTATION_MODELS = {
  // IAU WGCCRE 2015 (Archinal et al. 2018)
  ceres: { ra0: 291.418, dec0: 66.764, W0: 170.65, Wdot: 952.1532 },
  // 자전축 미상, 자전 주기만 반영: 에리스 약 15.8일, 하우메아 3.9155시간, 마케마케 22.83시간
  eris: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 360 / 15.79 },
  haumea: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 360 / (3.9155 / 24) },
  makemake: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 360 / (22.83 / 24) },
  // 소행성·혜성. 베스타·에로스·67P는 IAU WGCCRE 2015, 베누는 오시리스-렉스 형상 모델의 자전축(역자전).
  // 나머지는 자전축이 불확실하거나(팔라스) 불규칙하게 굴러서(핼리, ʻ오우무아무아) 자전 주기만 반영한다.
  vesta: { ra0: 309.031, dec0: 42.235, W0: 285.39, Wdot: 1617.3329428 },
  pallas: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 360 / (7.8132 / 24) },
  eros: { ra0: 11.35, dec0: 17.22, W0: 326.07, Wdot: 1639.38864745 },
  bennu: { ra0: 85.45, dec0: -60.17, W0: 0, Wdot: -360 / (4.296057 / 24) },
  halley: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 360 / (52.8 / 24) },
  churyumov: { ra0: 69.54, dec0: 64.11, W0: 114.69, Wdot: 696.543884 },
  oumuamua: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 360 / (8.67 / 24) },
  // 탐사선은 자전 모델 대신 모형이 고이득 안테나를 지구 쪽으로 향한다 (SpacecraftBody.jsx)
  voyager1: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 0 },
  voyager2: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 0 },
  newHorizons: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 0 },
  pioneer10: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 0 },
  pioneer11: { ...ECLIPTIC_NORTH, W0: 0, Wdot: 0 },
  // 갈릴레이 위성 — IAU WGCCRE 2015. 목성 섭동에 의한 주기항(최대 약 0.7도)은 생략했다.
  // 자전 주기가 공전 주기와 같아(조석 고정) 경도 0도가 늘 목성 쪽을 향한다.
  io: { ra0: 268.05, ra1: -0.009, dec0: 64.5, dec1: 0.003, W0: 200.39, Wdot: 203.4889538 },
  europa: { ra0: 268.08, ra1: -0.009, dec0: 64.51, dec1: 0.003, W0: 36.022, Wdot: 101.3747235 },
  ganymede: { ra0: 268.2, ra1: -0.009, dec0: 64.57, dec1: 0.003, W0: 44.064, Wdot: 50.3176081 },
  callisto: { ra0: 268.72, ra1: -0.009, dec0: 64.83, dec1: 0.003, W0: 259.51, Wdot: 21.5710715 },
}
