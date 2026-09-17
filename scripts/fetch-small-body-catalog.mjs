// JPL SBDB에서 소천체 궤도 요소 목록을 받아 public/data/small-bodies.json 을 만든다.
// 화면에 점으로 뿌려 소행성대·트로이군·카이퍼 벨트의 분포를 보여 주는 용도다.
//
// 궤도 요소는 한 벌뿐이라 2체 문제로만 전파한다. 기준 시각(대부분 2026년)에서 수십 년 멀어지면
// 목성 섭동 때문에 수 도까지 어긋날 수 있다. 정밀한 위치가 필요한 천체는 fetch-small-body-elements.mjs를 쓴다.
//
// 실행: node scripts/fetch-small-body-catalog.mjs

import { mkdirSync, writeFileSync } from 'node:fs'

const API = 'https://ssd-api.jpl.nasa.gov/sbdb_query.api'

// H(절대 등급)가 작을수록 크다. H 14는 지름 약 5–10 km, H 20은 약 300–700 m.
const GROUPS = [
  { id: 'mainBelt', label: '소행성대', params: { 'sb-kind': 'a', 'sb-class': 'IMB,MBA,OMB' }, maxH: 14 },
  { id: 'nearEarth', label: '근지구 소행성', params: { 'sb-kind': 'a', 'sb-group': 'neo' }, maxH: 20 },
  { id: 'trojans', label: '목성 트로이군', params: { 'sb-kind': 'a', 'sb-class': 'TJN' }, maxH: 14 },
  { id: 'centaurs', label: '켄타우루스', params: { 'sb-kind': 'a', 'sb-class': 'CEN' } },
  { id: 'kuiperBelt', label: '카이퍼 벨트', params: { 'sb-kind': 'a', 'sb-class': 'TNO' } },
]

/** 모든 궤도 요소를 이 시각의 평균근점이각으로 맞춘다 (JD, TDB) */
const REFERENCE_EPOCH = 2461200.5 // 2026-06-06, SBDB 현재 기준 시각
const GAUSS_DEG_PER_DAY = 0.01720209895 * (180 / Math.PI) // 가우스 중력 상수 k, a = 1 AU일 때 평균 운동

const round = (value, digits) => Number(value.toFixed(digits))

async function fetchGroup({ params, maxH }) {
  const query = new URLSearchParams({ fields: 'epoch,a,e,i,om,w,ma', ...params })
  if (maxH) query.set('sb-cdata', JSON.stringify({ AND: [`H|LT|${maxH}`] }))
  const response = await fetch(`${API}?${query}`)
  const json = await response.json()
  if (!json.data) throw new Error(`SBDB 응답 오류: ${JSON.stringify(json).slice(0, 500)}`)
  return json.data
}

const groups = []
for (const group of GROUPS) {
  const rows = await fetchGroup(group)
  const data = []
  let skipped = 0
  for (const row of rows) {
    const [epoch, a, e, i, om, w, ma] = row.map(Number)
    // 쌍곡선·포물선 궤도나 요소가 빠진 천체는 점 목록에서 뺀다
    if (!(a > 0) || !(e >= 0 && e < 1) || [i, om, w, ma, epoch].some(Number.isNaN)) {
      skipped++
      continue
    }
    const n = GAUSS_DEG_PER_DAY / a ** 1.5
    const M = (((ma + n * (REFERENCE_EPOCH - epoch)) % 360) + 360) % 360
    data.push(round(a, 4), round(e, 4), round(i, 2), round(om, 2), round(w, 2), round(M, 2))
  }
  console.log(`${group.label}: ${data.length / 6}개 (제외 ${skipped}개)`)
  groups.push({ id: group.id, label: group.label, maxH: group.maxH ?? null, count: data.length / 6, data })
}

const out = {
  source: 'JPL Small-Body Database Query API',
  fetched: new Date().toISOString().slice(0, 10),
  referenceEpochJD: REFERENCE_EPOCH,
  frame: '태양 중심, J2000 황도',
  columns: ['a(AU)', 'e', 'i(도)', 'Omega(도)', 'omega(도)', 'M(도, 기준 시각)'],
  groups,
}

mkdirSync(new URL('../public/data/', import.meta.url), { recursive: true })
writeFileSync(new URL('../public/data/small-bodies.json', import.meta.url), JSON.stringify(out))
