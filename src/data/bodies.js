// 천체의 기본 정보. 반지름은 평균 반지름(km), 색은 텍스처가 없을 때 쓰는 근사색이다.
// texture는 public/textures/ 안의 파일 (scripts/fetch-textures.mjs가 생성, Solar System Scope CC BY 4.0).
// 질량·중력·설명 같은 정보 패널용 데이터는 bodyInfo.js에 있다.

const PLANET_ORBIT_COLOR = '#6d86a6'
const DWARF_ORBIT_COLOR = '#c98544'
const MOON_ORBIT_COLOR = '#8f9aa8'
const ASTEROID_ORBIT_COLOR = '#a39377'
const COMET_ORBIT_COLOR = '#5fc1c9'
const SPACECRAFT_COLOR = '#f2d479'

export const BODIES = {
  sun: { name: '태양', kind: 'star', radiusKm: 695_700, color: '#ffd27a', texture: 'sun.webp' },
  mercury: {
    name: '수성',
    kind: 'planet',
    radiusKm: 2439.7,
    color: '#9c9086',
    orbitColor: PLANET_ORBIT_COLOR,
    texture: 'mercury.webp',
  },
  venus: {
    name: '금성',
    kind: 'planet',
    radiusKm: 6051.8,
    color: '#e0c08a',
    orbitColor: PLANET_ORBIT_COLOR,
    texture: 'venus.webp', // 두꺼운 구름층
  },
  earth: {
    name: '지구',
    kind: 'planet',
    radiusKm: 6371.0,
    color: '#4f7fd0',
    orbitColor: PLANET_ORBIT_COLOR,
    // 낮·밤·구름·바다 반사를 셰이더로 합성한다 (EarthSurface.jsx)
    textures: {
      day: 'earth_day.webp',
      night: 'earth_night.webp',
      clouds: 'earth_clouds.webp',
      specular: 'earth_specular.webp',
    },
  },
  mars: {
    name: '화성',
    kind: 'planet',
    radiusKm: 3389.5,
    color: '#c1603f',
    orbitColor: PLANET_ORBIT_COLOR,
    texture: 'mars.webp',
  },
  jupiter: {
    name: '목성',
    kind: 'planet',
    radiusKm: 69_911,
    color: '#d8b48a',
    orbitColor: PLANET_ORBIT_COLOR,
    texture: 'jupiter.webp',
  },
  saturn: {
    name: '토성',
    kind: 'planet',
    radiusKm: 58_232,
    color: '#e3c98a',
    orbitColor: PLANET_ORBIT_COLOR,
    texture: 'saturn.webp',
    // 고리 텍스처가 덮는 반지름 범위(km). C고리 안쪽(74,658km)과 A고리 바깥(136,775km)이
    // 텍스처 양 끝의 투명 구간 안쪽에 오도록 맞췄다.
    rings: { innerKm: 69_660, outerKm: 141_060, texture: 'saturn_ring.webp' },
  },
  uranus: {
    name: '천왕성',
    kind: 'planet',
    radiusKm: 25_362,
    color: '#8fd3d9',
    orbitColor: PLANET_ORBIT_COLOR,
    texture: 'uranus.webp',
  },
  neptune: {
    name: '해왕성',
    kind: 'planet',
    radiusKm: 24_622,
    color: '#5b7fd4',
    orbitColor: PLANET_ORBIT_COLOR,
    texture: 'neptune.webp',
  },
  // 왜소행성은 실제 관측 기반 전구 텍스처가 없어 단색으로 둔다
  ceres: { name: '세레스', kind: 'dwarf', radiusKm: 469.7, color: '#9a9a94', orbitColor: DWARF_ORBIT_COLOR },
  pluto: { name: '명왕성', kind: 'dwarf', radiusKm: 1188.3, color: '#c8b6a0', orbitColor: DWARF_ORBIT_COLOR },
  eris: { name: '에리스', kind: 'dwarf', radiusKm: 1163, color: '#d7d7d2', orbitColor: DWARF_ORBIT_COLOR },
  haumea: { name: '하우메아', kind: 'dwarf', radiusKm: 798, color: '#cfc8bd', orbitColor: DWARF_ORBIT_COLOR },
  makemake: { name: '마케마케', kind: 'dwarf', radiusKm: 715, color: '#c4a58e', orbitColor: DWARF_ORBIT_COLOR },
  // 소행성·혜성·성간 천체: Horizons 다중 시점 궤도 요소 (scripts/fetch-small-body-elements.mjs)
  vesta: { name: '베스타', kind: 'asteroid', radiusKm: 262.7, color: '#b3a894', orbitColor: ASTEROID_ORBIT_COLOR },
  pallas: { name: '팔라스', kind: 'asteroid', radiusKm: 256, color: '#9c9a92', orbitColor: ASTEROID_ORBIT_COLOR },
  eros: { name: '에로스', kind: 'asteroid', radiusKm: 8.4, color: '#b59a78', orbitColor: ASTEROID_ORBIT_COLOR },
  bennu: { name: '베누', kind: 'asteroid', radiusKm: 0.245, color: '#6d6a66', orbitColor: ASTEROID_ORBIT_COLOR },
  halley: { name: '핼리 혜성', kind: 'comet', radiusKm: 5.5, color: '#8a8378', orbitColor: COMET_ORBIT_COLOR, tail: true },
  churyumov: {
    name: '추류모프-게라시멘코 혜성',
    kind: 'comet',
    radiusKm: 1.65,
    color: '#6f6b66',
    orbitColor: COMET_ORBIT_COLOR,
    tail: true,
  },
  oumuamua: { name: 'ʻ오우무아무아', kind: 'interstellar', radiusKm: 0.1, color: '#b0775a', orbitColor: '#e0a060' },
  // 탐사선: JPL Horizons 궤적 (scripts/fetch-spacecraft.mjs). radiusKm은 충돌·라벨 계산용 크기,
  // viewRadiusKm은 자동 비행이 도착했을 때 보여 줄 모형 크기(실제보다 크게 그린다)
  voyager1: { name: '보이저 1호', kind: 'spacecraft', radiusKm: 0.004, viewRadiusKm: 2500, color: SPACECRAFT_COLOR, pathColor: '#f2d479' },
  voyager2: { name: '보이저 2호', kind: 'spacecraft', radiusKm: 0.004, viewRadiusKm: 2500, color: SPACECRAFT_COLOR, pathColor: '#9fd3ff' },
  newHorizons: { name: '뉴호라이즌스', kind: 'spacecraft', radiusKm: 0.002, viewRadiusKm: 2500, color: SPACECRAFT_COLOR, pathColor: '#b8f28a' },
  pioneer10: { name: '파이어니어 10호', kind: 'spacecraft', radiusKm: 0.002, viewRadiusKm: 2500, color: SPACECRAFT_COLOR, pathColor: '#f2a38a' },
  pioneer11: { name: '파이어니어 11호', kind: 'spacecraft', radiusKm: 0.002, viewRadiusKm: 2500, color: SPACECRAFT_COLOR, pathColor: '#d9a3f2' },
  // 위성: parent는 모행성. 갈릴레이 위성은 받아 둔 전구 텍스처가 없어 단색으로 둔다
  moon: {
    name: '달',
    kind: 'moon',
    parent: 'earth',
    radiusKm: 1737.4,
    color: '#b8b5ae',
    orbitColor: MOON_ORBIT_COLOR,
    texture: 'moon.webp',
  },
  io: { name: '이오', kind: 'moon', parent: 'jupiter', radiusKm: 1821.6, color: '#d8c26a', orbitColor: MOON_ORBIT_COLOR },
  europa: { name: '유로파', kind: 'moon', parent: 'jupiter', radiusKm: 1560.8, color: '#cbbba1', orbitColor: MOON_ORBIT_COLOR },
  ganymede: { name: '가니메데', kind: 'moon', parent: 'jupiter', radiusKm: 2634.1, color: '#9d9284', orbitColor: MOON_ORBIT_COLOR },
  callisto: { name: '칼리스토', kind: 'moon', parent: 'jupiter', radiusKm: 2410.3, color: '#6e655b', orbitColor: MOON_ORBIT_COLOR },
}

export const BODY_IDS = Object.keys(BODIES)

/** 태양을 제외한 모든 천체 (위치를 매 프레임 계산하는 대상) */
export const ORBITING_IDS = BODY_IDS.filter((id) => id !== 'sun')

/** 태양을 직접 도는 천체 (행성·왜소행성·소천체) */
export const HELIO_IDS = ORBITING_IDS.filter((id) => !BODIES[id].parent && BODIES[id].kind !== 'spacecraft')

/** 탐사선 (궤적 자료로 위치를 구한다) */
export const SPACECRAFT_BODY_IDS = ORBITING_IDS.filter((id) => BODIES[id].kind === 'spacecraft')

/** 행성을 도는 위성 */
export const MOON_IDS = ORBITING_IDS.filter((id) => BODIES[id].parent)
