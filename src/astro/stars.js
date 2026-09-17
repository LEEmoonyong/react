import constellationData from '../data/sky/constellations.json'
import { GREEK_LETTERS, STAR_NAMES_KO } from '../data/starNames.js'
import { equatorialToEcliptic } from './frames.js'
import { RAD } from './math.js'

// 근처 항성(HYG, 100광년 이내) 계산. 위치는 J2000 적도 직교 좌표(파섹)로 받아
// 태양계와 같은 J2000 황도 좌표(AU)로 옮긴다. 고유 운동은 반영하지 않는다(J2000 위치).

/** 1 파섹, AU */
export const PARSEC_AU = 206_264.806
/** 1 광년, AU */
export const LIGHT_YEAR_AU = 63_241.077
/** 태양의 절대 등급(V) */
export const SUN_ABSOLUTE_MAGNITUDE = 4.83

const FIELDS = ['id', 'hip', 'proper', 'bayerFlamsteed', 'gliese', 'constellation', 'x', 'y', 'z', 'absmag', 'mag', 'ci', 'spect', 'lum']

const CONSTELLATION_KO = Object.fromEntries(constellationData.map((c) => [c.abbr, c.ko]))

/** 목록 JSON의 한 행 → 별 객체 (위치는 황도 AU) */
export function parseStar(row) {
  const star = Object.fromEntries(FIELDS.map((field, i) => [field, row[i]]))
  const eq = { x: star.x * PARSEC_AU, y: star.y * PARSEC_AU, z: star.z * PARSEC_AU }
  star.position = equatorialToEcliptic(eq)
  star.distanceAU = Math.hypot(eq.x, eq.y, eq.z)
  star.key = `star:${star.id}`
  star.name = starDisplayName(star)
  return star
}

/** "9Alp1CMa", "52Tau Cet", "61    Cyg" 같은 HYG 바이어·플램스티드 표기 → "큰개자리 α1" */
export function bayerFlamsteedName(bf, constellation) {
  if (!bf) return null
  const match = bf.match(/^(\d+)?\s*([A-Z][a-z]{1,2})?(\d)?\s*([A-Z][A-Za-z]{2})$/)
  if (!match) return null
  const [, flamsteed, greek, component, abbr] = match
  const conKo = CONSTELLATION_KO[abbr ?? constellation]
  if (!conKo) return null
  if (greek && GREEK_LETTERS[greek]) return `${conKo} ${GREEK_LETTERS[greek]}${component ?? ''}`
  if (flamsteed) return `${conKo} ${flamsteed}`
  return null
}

/** 화면에 쓸 이름: 한국어 고유 이름 → 바이어·플램스티드 → 글리제 → 영어 고유 이름 → HIP → HYG 번호 */
export function starDisplayName(star) {
  return (
    STAR_NAMES_KO[star.proper] ??
    bayerFlamsteedName(star.bayerFlamsteed, star.constellation) ??
    (star.gliese ? star.gliese.replace(/^(Gl|GJ)\s*/, '글리제 ').replace(/^NN\s*/, 'NN ') : null) ??
    star.proper ??
    (star.hip ? `HIP ${star.hip}` : `HYG ${star.id}`)
  )
}

/** 거리(AU)와 절대 등급 → 겉보기 등급 */
export function apparentMagnitude(absoluteMagnitude, distanceAU) {
  const parsecs = Math.max(distanceAU / PARSEC_AU, 1e-9)
  return absoluteMagnitude + 5 * Math.log10(parsecs) - 5
}

/** 황도 벡터 → J2000 적경(시)·적위(도) */
export function raDecOf(v) {
  const eps = (84_381.406 / 3600) / RAD
  const y = Math.cos(eps) * v.y - Math.sin(eps) * v.z
  const z = Math.sin(eps) * v.y + Math.cos(eps) * v.z
  const r = Math.hypot(v.x, y, z)
  const ra = ((((Math.atan2(y, v.x) * RAD) % 360) + 360) % 360) / 15
  return { raHours: ra, decDeg: Math.asin(z / r) * RAD }
}

/**
 * 좌표 하나를 32비트 실수 두 개(high, low)로 나눈다. GPU에서 (high − 카메라 high) + (low − 카메라 low)로 빼면
 * 수백만 AU 떨어진 곳에서도 카메라 근처 정밀도가 유지된다 (상대 좌표 렌더링).
 */
export const SPLIT_UNIT = 1024

export function splitHighLow(value) {
  const high = Math.round(value / SPLIT_UNIT) * SPLIT_UNIT
  return [high, value - high]
}

/** 광도(태양 = 1) → 반지름 어림값(태양 반지름 단위): 주계열성 L ∝ R^4 근사 (표시 크기용) */
export function roughRadiusSolar(luminosity) {
  return Math.min(Math.max(luminosity ** 0.25, 0.1), 5)
}

/** 분광형 첫 글자 → 한국어 설명 */
export function spectralClassName(spect) {
  const letter = spect?.trim()[0]
  const names = {
    O: 'O형 (푸른 초고온 별)',
    B: 'B형 (청백색 고온 별)',
    A: 'A형 (흰색 별)',
    F: 'F형 (황백색 별)',
    G: 'G형 (태양과 같은 노란 별)',
    K: 'K형 (주황색 별)',
    M: 'M형 (붉은 왜성)',
    D: '백색 왜성',
  }
  return names[letter] ?? '알 수 없음'
}
