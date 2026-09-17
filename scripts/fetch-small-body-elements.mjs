// JPL Horizons에서 소천체의 접촉 궤도 요소를 여러 기준 시각에 대해 받아
// src/data/smallBodyElements.js 를 만든다.
//
// 궤도 요소 한 벌을 2체 문제로 전파하면 기준 시각에서 멀어질수록 섭동 오차가 쌓인다
// (세레스는 수십 년에 수 도). 그래서 일정 간격의 요소를 저장해 두고 가장 가까운 것을 쓴다.
//
// 실행: node scripts/fetch-small-body-elements.mjs

import { writeFileSync } from 'node:fs'

const FIRST_YEAR = 1700
const LAST_YEAR = 2300

// firstYear·lastYear를 생략하면 1700–2300년.
// 근지구 소행성·혜성은 행성 근접 통과로 궤도가 자주 바뀌어 1년 간격으로 받는다.
const BODIES = [
  { id: 'ceres', command: '1;', stepYears: 2 },
  { id: 'eris', command: '136199;', stepYears: 10 },
  { id: 'haumea', command: '136108;', stepYears: 10 },
  { id: 'makemake', command: '136472;', stepYears: 10 },
  { id: 'vesta', command: '4;', stepYears: 2 },
  { id: 'pallas', command: '2;', stepYears: 2 },
  { id: 'eros', command: '433;', stepYears: 1 },
  { id: 'bennu', command: '101955;', stepYears: 1, firstYear: 1901, lastYear: 2135 }, // Horizons 궤도 해가 1900–2135년만 있다
  { id: 'halley', command: 'DES=1P;CAP;', stepYears: 1 },
  { id: 'churyumov', command: 'DES=67P;CAP;', stepYears: 1 },
  // 쌍곡선 궤도(A가 음수, e > 1). 태양에서 수백 AU 밖에서는 태양이 목성 때문에 흔들리는 효과로
  // 태양 중심 요소가 크게 요동치므로(1700년 e = 1.0~1.7) 태양 가까이 지난 기간만 받는다.
  // 근일점(2017-09-09) 전후에는 궤도가 빠르게 휘므로 10일 간격으로 받는다
  {
    id: 'oumuamua',
    command: 'DES=1I;',
    stepYears: 1,
    ranges: [
      ['1990-01-01', '2016-01-01', '1 y'],
      ['2016-01-11', '2020-01-01', '10 d'],
      ['2021-01-01', '2045-01-01', '1 y'],
    ],
  },
]

async function fetchElements({ command, stepYears, firstYear = FIRST_YEAR, lastYear = LAST_YEAR, ranges }) {
  if (ranges) {
    const parts = []
    for (const [start, stop, step] of ranges) parts.push(await fetchRange(command, start, stop, step))
    return { name: parts[0].name, rows: parts.flatMap((part) => part.rows) }
  }
  return fetchRange(command, `${firstYear}-01-01`, `${lastYear}-01-01`, `${stepYears} y`)
}

async function fetchRange(command, start, stop, step) {
  const params = new URLSearchParams({
    format: 'text',
    COMMAND: `'${command}'`,
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'ELEMENTS'",
    CENTER: "'500@10'",
    REF_PLANE: "'ECLIPTIC'",
    REF_SYSTEM: "'ICRF'",
    OUT_UNITS: "'AU-D'",
    CSV_FORMAT: "'YES'",
    START_TIME: `'${start}'`,
    STOP_TIME: `'${stop}'`,
    STEP_SIZE: `'${step}'`,
  })
  const text = await (await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${params}`)).text()
  const [head, rest] = text.split('$$SOE')
  if (!rest) throw new Error(`Horizons 응답에 데이터가 없습니다:\n${text.slice(0, 3000)}`)
  const name = head.match(/Target body name:\s*(.+?)\s{2,}/)?.[1] ?? head.match(/Target body name:\s*(.+?)\s*\{/)?.[1] ?? command
  const header = head
    .trim()
    .split('\n')
    .findLast((line) => line.includes('JDTDB'))
    .split(',')
    .map((s) => s.trim())
  const col = (key) => header.indexOf(key)
  const rows = rest
    .split('$$EOE')[0]
    .trim()
    .split('\n')
    .map((line) => line.split(',').map((s) => s.trim()))
    .map((c) => ['JDTDB', 'A', 'EC', 'IN', 'W', 'OM', 'MA', 'N'].map((k) => Number(c[col(k)])))
  return { name, rows }
}

const out = [
  '// 이 파일은 scripts/fetch-small-body-elements.mjs 가 생성한다. 직접 고치지 말 것.',
  '//',
  `// JPL Horizons 접촉 궤도 요소, ${new Date().toISOString().slice(0, 10)} 조회`,
  '// 태양 중심, J2000 황도 기준(REF_SYSTEM=ICRF, REF_PLANE=ECLIPTIC), 시각은 TDB.',
  '// 각 행: [epochJD, a(AU), e, I(도), omega(도), Omega(도), M0(도), n(도/일)]',
  '// 쌍곡선 궤도(e > 1)는 a가 음수이고 M0은 쌍곡선 평균근점이각이다.',
  '// 명왕성은 섭동이 커서 여기 두지 않고 astronomy-engine으로 계산한다.',
  '',
  'export const SMALL_BODY_ELEMENT_SETS = {',
]
for (const body of BODIES) {
  const { name, rows } = await fetchElements(body)
  console.log(`${body.id}: ${name}, ${rows.length}개`)
  out.push(`  ${body.id}: {`, `    name: ${JSON.stringify(name)},`, `    stepYears: ${body.stepYears},`, '    sets: [')
  // 유효숫자 12자리면 위치 오차가 1 m보다 작다 (파일 크기를 줄이려고 반올림)
  for (const r of rows) out.push(`      [${r.map((v) => Number(v.toPrecision(12))).join(', ')}],`)
  out.push('    ],', '  },')
}
out.push('}', '')

writeFileSync(new URL('../src/data/smallBodyElements.js', import.meta.url), out.join('\n'))
