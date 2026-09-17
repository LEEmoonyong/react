// JPL Horizons에서 탐사선 궤적(태양 중심 위치)을 받아 src/data/space/spacecraftTrajectories.json 을 만든다.
// 줄인 뒤 약 70 KB라 앱 번들에 넣어 동기로 쓴다.
//
// - 순항 구간은 1일, 행성 근접 통과 전후 5일은 1시간, 최근접 무렵은 5분 간격으로 받는다.
// - 시간에 대한 선형 보간으로 되살렸을 때의 오차가 허용값 안이면 중간 점을 버린다.
//   허용값은 가장 가까운 천체(태양·행성)까지 거리의 0.1%(최소 300 km)라, 근접 통과 부근은 촘촘하게 남는다.
//
// 실행: node scripts/fetch-spacecraft.mjs

import { AstroTime, Body, HelioVector } from 'astronomy-engine'
import { mkdirSync, writeFileSync } from 'node:fs'

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
const AU_KM = 149_597_870.7
const JD_J2000 = 2_451_545
const OBLIQUITY = (84_381.406 / 3600) * (Math.PI / 180)

const SPACECRAFT = [
  {
    id: 'voyager1',
    command: '-31',
    start: '1977-09-05 14:00',
    stop: '2100-01-01',
    flybys: ['1979-03-05', '1980-11-12'],
  },
  {
    id: 'voyager2',
    command: '-32',
    start: '1977-08-20 16:00',
    stop: '2100-01-01',
    flybys: ['1979-07-09', '1981-08-26', '1986-01-24', '1989-08-25'],
  },
  {
    id: 'newHorizons',
    command: '-98',
    start: '2006-01-19 20:00',
    stop: '2049-12-31',
    flybys: ['2007-02-28', '2015-07-14', '2019-01-01'],
  },
  { id: 'pioneer10', command: '-23', start: '1972-03-03 03:00', stop: '2049-12-31', flybys: ['1973-12-04'] },
  { id: 'pioneer11', command: '-24', start: '1973-04-06 04:00', stop: '2049-12-31', flybys: ['1974-12-03', '1979-09-01'] },
]

const PLANETS = [Body.Mercury, Body.Venus, Body.Earth, Body.Mars, Body.Jupiter, Body.Saturn, Body.Uranus, Body.Neptune, Body.Pluto]
const MIN_TOLERANCE_AU = 300 / AU_KM
const RELATIVE_TOLERANCE = 0.001
const MAX_GAP_SAMPLES = 400

async function fetchVectors(command, start, stop, step) {
  const params = new URLSearchParams({
    format: 'text',
    COMMAND: `'${command}'`,
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'VECTORS'",
    CENTER: "'500@10'",
    REF_PLANE: "'ECLIPTIC'",
    REF_SYSTEM: "'ICRF'",
    OUT_UNITS: "'AU-D'",
    VEC_TABLE: "'1'",
    CSV_FORMAT: "'YES'",
    TIME_TYPE: "'TDB'",
    START_TIME: `'${start}'`,
    STOP_TIME: `'${stop}'`,
    STEP_SIZE: `'${step}'`,
  })
  const text = await (await fetch(`${API}?${params}`)).text()
  const body = text.split('$$SOE')[1]?.split('$$EOE')[0]
  if (!body) throw new Error(`${command} ${start}–${stop}: ${text.slice(0, 1500)}`)
  return body
    .trim()
    .split('\n')
    .map((line) => line.split(',').map((s) => s.trim()))
    .map((c) => [Number(c[0]), Number(c[2]), Number(c[3]), Number(c[4])])
}

const isoPlusDays = (iso, days) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 16).replace('T', ' ')

/** 가장 가까운 천체(태양 또는 행성)까지의 거리, AU */
function nearestBodyDistance([jd, x, y, z]) {
  let nearest = Math.hypot(x, y, z)
  const time = AstroTime.FromTerrestrialTime(jd - JD_J2000)
  for (const body of PLANETS) {
    const v = HelioVector(body, time)
    // astronomy-engine은 J2000 적도 좌표 → 황도 좌표로 돌린다
    const py = Math.cos(OBLIQUITY) * v.y + Math.sin(OBLIQUITY) * v.z
    const pz = -Math.sin(OBLIQUITY) * v.y + Math.cos(OBLIQUITY) * v.z
    nearest = Math.min(nearest, Math.hypot(x - v.x, y - py, z - pz))
  }
  return nearest
}

/** 시간 선형 보간 오차가 허용값 안인 중간 점을 버린다 (앞에서부터 욕심껏 늘린다) */
function simplify(samples) {
  const tolerance = samples.map((s) => Math.max(MIN_TOLERANCE_AU, RELATIVE_TOLERANCE * nearestBodyDistance(s)))
  const kept = [samples[0]]
  let anchor = 0
  while (anchor < samples.length - 1) {
    let end = anchor + 1
    for (let candidate = anchor + 2; candidate < samples.length && candidate - anchor <= MAX_GAP_SAMPLES; candidate++) {
      const [ta, ...a] = samples[anchor]
      const [tb, ...b] = samples[candidate]
      let ok = true
      for (let k = anchor + 1; k < candidate; k++) {
        const [tk, ...p] = samples[k]
        const f = (tk - ta) / (tb - ta)
        const error = Math.hypot(...p.map((value, axis) => value - (a[axis] + (b[axis] - a[axis]) * f)))
        if (error > tolerance[k]) {
          ok = false
          break
        }
      }
      if (!ok) break
      end = candidate
    }
    kept.push(samples[end])
    anchor = end
  }
  return kept
}

const round = (value, digits) => Number(value.toPrecision(digits))

const out = { source: 'JPL Horizons', fetched: new Date().toISOString().slice(0, 10), frame: '태양 중심, J2000 황도, AU, TDB', spacecraft: {} }

for (const craft of SPACECRAFT) {
  const pieces = [await fetchVectors(craft.command, craft.start, craft.stop, '1 d')]
  // 발사 직후 10일과 근접 통과 전후 5일은 1시간, 최근접 전후 1일은 5분 간격 (궤도가 급하게 휜다)
  pieces.push(await fetchVectors(craft.command, craft.start, isoPlusDays(craft.start.slice(0, 10), 10), '1 h'))
  for (const date of craft.flybys) {
    pieces.push(await fetchVectors(craft.command, isoPlusDays(date, -5), isoPlusDays(date, 5), '1 h'))
    pieces.push(await fetchVectors(craft.command, isoPlusDays(date, -1), isoPlusDays(date, 2), '5 m'))
  }
  const byJd = new Map()
  for (const row of pieces.flat()) byJd.set(row[0].toFixed(6), row)
  const samples = [...byJd.values()].sort((a, b) => a[0] - b[0])
  const kept = simplify(samples)
  console.log(`${craft.id}: ${samples.length}개 → ${kept.length}개`)
  out.spacecraft[craft.id] = kept.map(([jd, x, y, z]) => [round(jd, 12), round(x, 9), round(y, 9), round(z, 9)])
}

mkdirSync(new URL('../src/data/space/', import.meta.url), { recursive: true })
writeFileSync(new URL('../src/data/space/spacecraftTrajectories.json', import.meta.url), JSON.stringify(out))
