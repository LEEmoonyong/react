// HYG 항성 데이터베이스(v4.1)에서 태양으로부터 100광년 안의 별을 골라 public/data/nearby-stars.json 을 만든다.
// 원본 CSV(약 34 MB)는 저장하지 않고 필요한 칸만 남긴다.
//
// 출처: David Nash, HYG Database (https://github.com/astronexus/HYG-Database) — CC BY-SA 4.0.
// 이 스크립트가 만든 파일도 같은 라이선스(CC BY-SA 4.0)를 따른다.
//
// 실행: node scripts/fetch-nearby-stars.mjs

import { mkdirSync, writeFileSync } from 'node:fs'

const SOURCE = 'https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv'
const LIGHT_YEARS_PER_PARSEC = 3.261563777
const MAX_LIGHT_YEARS = 100

/** 따옴표로 감싼 칸이 있는 CSV 한 줄 (칸 안에 쉼표는 없다) */
const splitRow = (line) => line.split(',').map((cell) => cell.replace(/^"|"$/g, ''))

const text = await (await fetch(SOURCE)).text()
const lines = text.split(/\r?\n/)
const header = splitRow(lines[0])
const col = Object.fromEntries(header.map((name, i) => [name, i]))

const round = (value, digits) => Number(Number(value).toFixed(digits))
const stars = []
for (const line of lines.slice(1)) {
  if (!line) continue
  const c = splitRow(line)
  const distance = Number(c[col.dist])
  // dist 0은 태양, 100000은 거리를 모르는 별
  if (!(distance > 0) || distance >= 100_000 || distance * LIGHT_YEARS_PER_PARSEC > MAX_LIGHT_YEARS) continue
  stars.push([
    Number(c[col.id]),
    c[col.hip] ? Number(c[col.hip]) : null,
    c[col.proper] || null,
    c[col.bf] || null,
    c[col.gl] || null,
    c[col.con] || null,
    round(c[col.x], 6),
    round(c[col.y], 6),
    round(c[col.z], 6),
    round(c[col.absmag], 3),
    round(c[col.mag], 2),
    c[col.ci] === '' ? null : round(c[col.ci], 3),
    c[col.spect] || null,
    round(c[col.lum], 6),
  ])
}
stars.sort((a, b) => Math.hypot(a[6], a[7], a[8]) - Math.hypot(b[6], b[7], b[8]))

const out = {
  source: 'HYG Database v4.1 (David Nash, astronexus) — CC BY-SA 4.0',
  fetched: new Date().toISOString().slice(0, 10),
  frame: 'J2000 적도 직교 좌표, 파섹 (+x 춘분점, +z 천구 북극)',
  maxLightYears: MAX_LIGHT_YEARS,
  fields: ['id', 'hip', 'proper', 'bayerFlamsteed', 'gliese', 'constellation', 'x', 'y', 'z', 'absmag', 'mag', 'ci', 'spect', 'lum'],
  stars,
}

mkdirSync(new URL('../public/data/', import.meta.url), { recursive: true })
writeFileSync(new URL('../public/data/nearby-stars.json', import.meta.url), JSON.stringify(out))
console.log(`${stars.length}개 별 (${MAX_LIGHT_YEARS}광년 이내)`)
