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

const BODIES = [
  { id: 'ceres', command: '1;', stepYears: 2 },
  { id: 'eris', command: '136199;', stepYears: 10 },
  { id: 'haumea', command: '136108;', stepYears: 10 },
  { id: 'makemake', command: '136472;', stepYears: 10 },
]

async function fetchElements({ command, stepYears }) {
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
    START_TIME: `'${FIRST_YEAR}-01-01'`,
    STOP_TIME: `'${LAST_YEAR}-01-01'`,
    STEP_SIZE: `'${stepYears} y'`,
  })
  const text = await (await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${params}`)).text()
  const [head, rest] = text.split('$$SOE')
  if (!rest) throw new Error(`Horizons 응답에 데이터가 없습니다:\n${text.slice(0, 3000)}`)
  const name = head.match(/Target body name:\s*(.+?)\s{2,}/)?.[1] ?? command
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
  '// 명왕성은 섭동이 커서 여기 두지 않고 astronomy-engine으로 계산한다.',
  '',
  'export const SMALL_BODY_ELEMENT_SETS = {',
]
for (const body of BODIES) {
  const { name, rows } = await fetchElements(body)
  console.log(`${body.id}: ${name}, ${rows.length}개`)
  out.push(`  ${body.id}: {`, `    name: '${name}',`, `    stepYears: ${body.stepYears},`, '    sets: [')
  for (const r of rows) out.push(`      [${r.join(', ')}],`)
  out.push('    ],', '  },')
}
out.push('}', '')

writeFileSync(new URL('../src/data/smallBodyElements.js', import.meta.url), out.join('\n'))
