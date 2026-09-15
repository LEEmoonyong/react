// d3-celestial 데이터에서 별·별자리를 받아 앱에서 쓰기 좋은 형태로 줄여 저장한다.
// https://github.com/ofrohn/d3-celestial (BSD-3-Clause)
//   stars.6.json: 6등급까지의 별 — XHIP (Anderson & Francis 2012, VizieR V/137D)
//   constellations.json, constellations.lines.json: IAU 88개 별자리 이름·선
//
// 실행: node scripts/fetch-sky-data.mjs

import { writeFileSync } from 'node:fs'

const BASE = 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data'
const OUT = new URL('../src/data/sky/', import.meta.url)

const getJson = async (name) => {
  const response = await fetch(`${BASE}/${name}`)
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`)
  return response.json()
}

// d3-celestial 좌표는 [적경(도, −180~180), 적위(도)]
const ra360 = (lon) => (lon < 0 ? lon + 360 : lon)
const round = (value, digits) => Number(value.toFixed(digits))

const [stars, names, lines] = await Promise.all([
  getJson('stars.6.json'),
  getJson('constellations.json'),
  getJson('constellations.lines.json'),
])

const starRows = stars.features
  .map(({ id, properties, geometry: { coordinates: [lon, dec] } }) => {
    const bv = Number.parseFloat(properties.bv)
    return [id, round(ra360(lon), 4), round(dec, 4), round(properties.mag, 2), Number.isFinite(bv) ? round(bv, 3) : null]
  })
  .sort((a, b) => a[3] - b[3])

writeFileSync(
  new URL('stars.json', OUT),
  JSON.stringify({ fields: ['hip', 'ra', 'dec', 'mag', 'bv'], stars: starRows }),
)

// 한국천문학회 표기와 다른 이름은 학회 표기로 맞춘다
const KO_OVERRIDES = {
  Cep: '케페우스자리',
  Cyg: '백조자리',
  Her: '헤르쿨레스자리',
  Phe: '봉황새자리',
  Pyx: '나침판자리',
}

// 뱀자리(Ser)처럼 두 부분으로 나뉜 별자리는 같은 id가 여러 번 나오므로 선을 합친다
const lineById = {}
for (const { id, geometry } of lines.features) {
  const polylines = geometry.coordinates.map((polyline) =>
    polyline.map(([lon, dec]) => [round(ra360(lon), 4), round(dec, 4)]),
  )
  lineById[id] = [...(lineById[id] ?? []), ...polylines]
}

const seen = new Set()
const constellations = names.features.map(({ id, properties, geometry: { coordinates: [lon, dec] } }) => {
  const first = !seen.has(id)
  seen.add(id)
  return {
    id: first ? id : id + '-2',
    abbr: id,
    ko: KO_OVERRIDES[id] ?? properties.ko,
    en: properties.en ?? properties.name,
    rank: Number(properties.rank),
    label: [round(ra360(lon), 3), round(dec, 3)],
    lines: first ? (lineById[id] ?? []) : [],
  }
})

writeFileSync(new URL('constellations.json', OUT), JSON.stringify(constellations))

writeFileSync(
  new URL('SOURCE.md', OUT),
  [
    '# 하늘 데이터 출처',
    '',
    '`scripts/fetch-sky-data.mjs`가 생성한다. 직접 고치지 말 것.',
    '',
    `- 조회일: ${new Date().toISOString().slice(0, 10)}`,
    '- [d3-celestial](https://github.com/ofrohn/d3-celestial) — Copyright (c) 2015, Olaf Frohn, BSD-3-Clause',
    '  - `stars.json`: 6등급까지의 별. 원본 XHIP: An Extended Hipparcos Compilation',
    '    (Anderson E., Francis C. 2012, VizieR V/137D)',
    '  - `constellations.json`: IAU 88개 별자리 이름(한국어 포함)·라벨 위치·별자리 선',
    '- 한국어 별자리 이름 5개(케페우스·백조·헤르쿨레스·봉황새·나침판자리)는 한국천문학회 표기로 바꿨다',
    '- 좌표: J2000 적경·적위(도)',
    '',
  ].join('\n'),
)

console.log(`별 ${starRows.length}개, 별자리 ${constellations.length}개`)
console.log('한국어 이름 없음:', constellations.filter((c) => !c.ko).map((c) => c.id).join(', ') || '없음')
console.log('선 없음:', constellations.filter((c) => c.lines.length === 0).map((c) => c.id).join(', ') || '없음')
console.log('id 중복:', constellations.length - new Set(constellations.map((c) => c.id)).size)
