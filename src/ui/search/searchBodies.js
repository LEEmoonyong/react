import { BODIES, BODY_IDS } from '../../data/bodies.js'
import { KIND_LABEL } from '../../data/bodyInfo.js'

// 천체 검색. 한글 이름, 초성("ㅈㄱ" → 지구), 영어 이름, 종류("위성")로 찾는다.

const CHOSUNG = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']
const HANGUL_START = 0xac00
const HANGUL_END = 0xd7a3

/** 한글 음절을 초성으로 바꾼다. 한글이 아닌 글자는 그대로 둔다 */
export function toChosung(text) {
  return [...text]
    .map((ch) => {
      const code = ch.charCodeAt(0)
      if (code < HANGUL_START || code > HANGUL_END) return ch
      return CHOSUNG[Math.floor((code - HANGUL_START) / 588)]
    })
    .join('')
}

const isChosungOnly = (text) => [...text].every((ch) => CHOSUNG.includes(ch))

const ENGLISH = {
  sun: 'sun',
  mercury: 'mercury',
  venus: 'venus',
  earth: 'earth',
  mars: 'mars',
  jupiter: 'jupiter',
  saturn: 'saturn',
  uranus: 'uranus',
  neptune: 'neptune',
  ceres: 'ceres',
  pluto: 'pluto',
  eris: 'eris',
  haumea: 'haumea',
  makemake: 'makemake',
  vesta: 'vesta',
  pallas: 'pallas',
  eros: 'eros',
  bennu: 'bennu',
  halley: 'halley comet',
  churyumov: 'churyumov gerasimenko 67p comet',
  oumuamua: 'oumuamua 1i interstellar',
  voyager1: 'voyager 1 spacecraft',
  voyager2: 'voyager 2 spacecraft',
  newHorizons: 'newhorizons new horizons spacecraft',
  pioneer10: 'pioneer 10 spacecraft',
  pioneer11: 'pioneer 11 spacecraft',
  moon: 'moon luna',
  io: 'io',
  europa: 'europa',
  ganymede: 'ganymede',
  callisto: 'callisto',
}

const normalize = (text) => text.trim().toLowerCase().replace(/\s+/g, '')

/**
 * @param {string} query
 * @returns {string[]} 잘 맞는 순서의 천체 id
 */
export function searchBodies(query, ids = BODY_IDS) {
  const q = normalize(query)
  if (!q) return [...ids]
  const scored = []
  ids.forEach((id, order) => {
    const body = BODIES[id]
    const name = normalize(body.name)
    let score = null
    if (name === q) score = 0
    else if (name.startsWith(q)) score = 1
    else if (name.includes(q)) score = 2
    else if (isChosungOnly(q) && toChosung(name).startsWith(q)) score = 3
    else if ((ENGLISH[id] ?? id).split(' ').some((word) => word.startsWith(q))) score = 4
    else if (normalize(KIND_LABEL[body.kind]).startsWith(q)) score = 5
    else if (body.parent && normalize(BODIES[body.parent].name) === q) score = 6 // "목성" → 목성의 위성도
    if (score !== null) scored.push({ id, score, order })
  })
  return scored.sort((a, b) => a.score - b.score || a.order - b.order).map((item) => item.id)
}

/**
 * 근처 항성 검색: 한국어 이름·초성·영어 고유 이름으로 찾는다 (이름이 따로 있는 별만).
 * @returns {string[]} 별 key, 가까운 별부터
 */
const GALAXY_NAMES = ['우리 은하', '은하수', '은하 중심', '궁수자리 A*', 'Milky Way', 'Sgr A*', 'Galaxy']

/** 우리 은하 검색: 이름이 맞으면 ['milkyway'] */
export function searchGalaxy(query) {
  const q = normalize(query)
  if (!q) return []
  const hit = GALAXY_NAMES.some((name) => {
    const n = normalize(name)
    return n.startsWith(q) || n.includes(q) || (isChosungOnly(q) && toChosung(n).startsWith(q))
  })
  return hit ? ['milkyway'] : []
}

/**
 * 외계행성 검색: 화면 이름("트라피스트-1 e")·목록 이름("TRAPPIST-1 e")·주인 별 이름으로 찾는다.
 * @param {{key:string, name:string, archiveName:string}[]} planets
 */
export function searchPlanets(query, planets) {
  const q = normalize(query)
  if (!q || !planets) return []
  const scored = []
  planets.forEach((planet, order) => {
    const name = normalize(planet.name)
    const archive = normalize(planet.archiveName)
    let score = null
    if (name === q || archive === q) score = 0
    else if (name.startsWith(q) || archive.startsWith(q)) score = 1
    else if (name.includes(q) || archive.includes(q)) score = 2
    else if (isChosungOnly(q) && toChosung(name).startsWith(q)) score = 3
    if (score !== null) scored.push({ key: planet.key, score, order })
  })
  return scored.sort((a, b) => a.score - b.score || a.order - b.order).map((item) => item.key)
}

export function searchStars(query, stars) {
  const q = normalize(query)
  if (!q || !stars) return []
  const scored = []
  stars.forEach((star, order) => {
    if (!star.proper && !star.bayerFlamsteed) return
    const name = normalize(star.name)
    let score = null
    if (name === q) score = 0
    else if (name.startsWith(q)) score = 1
    else if (name.includes(q)) score = 2
    else if (isChosungOnly(q) && toChosung(name).startsWith(q)) score = 3
    else if (star.proper && normalize(star.proper).startsWith(q)) score = 4
    if (score !== null) scored.push({ key: star.key, score, order })
  })
  return scored.sort((a, b) => a.score - b.score || a.order - b.order).map((item) => item.key)
}
