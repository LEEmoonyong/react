// 천체의 기본 정보. 반지름은 평균 반지름(km), 색은 텍스처가 없을 때 쓰는 근사색이다.
// texture는 public/textures/ 안의 파일 (scripts/fetch-textures.mjs가 생성, Solar System Scope CC BY 4.0).
// 질량·중력·설명 같은 정보 패널용 데이터는 7단계에서 추가한다.

const PLANET_ORBIT_COLOR = '#6d86a6'
const DWARF_ORBIT_COLOR = '#c98544'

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
}

export const BODY_IDS = Object.keys(BODIES)

/** 태양을 도는 천체 (태양 제외) */
export const ORBITING_IDS = BODY_IDS.filter((id) => id !== 'sun')
