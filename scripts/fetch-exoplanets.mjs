// NASA Exoplanet Archive(Planetary Systems Composite Parameters)에서 태양으로부터 100광년 안의 외계행성을 받아
// public/data/exoplanets.json 을 만든다. 주인 별은 근처 항성 목록(HYG)의 별과 짝지어 같은 3D 위치에 놓는다.
//   1) HIP 번호 → 2) 글리제 번호 → 3) 하늘에서 0.1° 안이고 거리가 25% 안인 별
// 짝이 없는 별(TRAPPIST-1처럼 HYG에 없는 어두운 별)은 아카이브의 적경·적위·거리를 그대로 쓴다.
//
// 출처: NASA Exoplanet Archive (https://exoplanetarchive.ipac.caltech.edu) — 캘리포니아 공과대학이 NASA 외계행성 탐사
// 프로그램 계약으로 운영. 사용 시 감사 문구를 표기한다.
//
// 실행: node scripts/fetch-exoplanets.mjs  (먼저 fetch-nearby-stars.mjs로 근처 항성 목록을 만들어 둔다)

import { readFileSync, writeFileSync } from 'node:fs'

const PARSEC_LY = 3.261563777
const MAX_PARSEC = 100 / PARSEC_LY
const COLUMNS = [
  'pl_name', 'hostname', 'pl_letter', 'hip_name', 'ra', 'dec', 'sy_dist', 'sy_plx', 'sy_vmag',
  'pl_orbper', 'pl_orbsmax', 'pl_orbeccen', 'pl_orbincl', 'pl_orblper', 'pl_tranmid',
  'pl_rade', 'pl_bmasse', 'pl_bmassprov', 'pl_eqt',
  'st_mass', 'st_rad', 'st_teff', 'st_lum', 'st_spectype', 'disc_year', 'discoverymethod', 'tran_flag', 'cb_flag',
]
const query = `select ${COLUMNS.join(',')} from pscomppars where (sy_dist < ${MAX_PARSEC.toFixed(4)} or sy_plx > ${(1000 / MAX_PARSEC).toFixed(3)}) order by hostname, pl_orbper`
const url = `https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=${encodeURIComponent(query)}&format=json`
// sy_dist가 연주 시차와 맞지 않는 별이 있어(예: GJ 411은 시차 392 mas = 2.55 pc인데 sy_dist 5.68) 시차를 먼저 쓴다
const rows = (await (await fetch(url)).json())
  .map((row) => ({ ...row, sy_dist: row.sy_plx > 0 ? 1000 / row.sy_plx : row.sy_dist }))
  .filter((row) => row.sy_dist < MAX_PARSEC)
  .sort((a, b) => a.sy_dist - b.sy_dist || a.hostname.localeCompare(b.hostname) || a.pl_orbper - b.pl_orbper)

const nearby = JSON.parse(readFileSync(new URL('../public/data/nearby-stars.json', import.meta.url), 'utf8'))
const F = Object.fromEntries(nearby.fields.map((name, i) => [name, i]))
const byHip = new Map(nearby.stars.filter((s) => s[F.hip]).map((s) => [s[F.hip], s]))
const glieseKey = (name) => name?.replace(/^(Gl|GJ)\s*/i, '').replace(/\s+/g, '').toUpperCase()
const byGliese = new Map(nearby.stars.filter((s) => s[F.gliese]).map((s) => [glieseKey(s[F.gliese]), s]))

const DEG = Math.PI / 180
function equatorialPc(ra, dec, dist) {
  return [dist * Math.cos(dec * DEG) * Math.cos(ra * DEG), dist * Math.cos(dec * DEG) * Math.sin(ra * DEG), dist * Math.sin(dec * DEG)]
}

function matchStar(row) {
  const hip = row.hip_name?.match(/HIP\s*(\d+)/)?.[1]
  if (hip && byHip.has(Number(hip))) return { star: byHip.get(Number(hip)), how: 'hip' }
  if (/^(GJ|Gl)\s/i.test(row.hostname)) {
    const star = byGliese.get(glieseKey(row.hostname))
    if (star) return { star, how: 'gliese' }
  }
  // 하늘에서 0.1° 안이고 거리가 25% 안인 별 중 가장 가까운 방향 (어두운 별은 HYG 거리 오차가 크다)
  const [ux, uy, uz] = equatorialPc(row.ra, row.dec, 1)
  let best = null
  let bestCos = Math.cos(0.1 * DEG)
  for (const star of nearby.stars) {
    const d = Math.hypot(star[F.x], star[F.y], star[F.z])
    const cos = (star[F.x] * ux + star[F.y] * uy + star[F.z] * uz) / d
    if (cos > bestCos && Math.abs(d - row.sy_dist) < 0.25 * row.sy_dist) {
      bestCos = cos
      best = star
    }
  }
  return best ? { star: best, how: 'position' } : { star: null, how: 'none' }
}

const num = (value, digits) => (value === null || value === undefined || value === '' ? null : Number(Number(value).toFixed(digits)))
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const systems = new Map()
const stats = { hip: 0, gliese: 0, position: 0, none: 0, skipped: 0 }
for (const row of rows) {
  if (!(row.pl_orbper > 0)) {
    stats.skipped++
    continue
  }
  let system = systems.get(row.hostname)
  if (!system) {
    const { star, how } = matchStar(row)
    stats[how]++
    system = {
      id: slug(row.hostname),
      host: row.hostname,
      starId: star ? star[F.id] : null,
      ra: num(row.ra, 5),
      dec: num(row.dec, 5),
      distPc: num(row.sy_dist, 4),
      vmag: num(row.sy_vmag, 2),
      mass: num(row.st_mass, 3),
      radius: num(row.st_rad, 3),
      teff: num(row.st_teff, 0),
      logLum: num(row.st_lum, 4),
      spect: row.st_spectype || null,
      circumbinary: row.cb_flag === 1,
      planets: [],
    }
    systems.set(row.hostname, system)
  }
  system.planets.push([
    row.pl_letter,
    row.pl_name,
    num(row.pl_orbper, 7),
    num(row.pl_orbsmax, 5),
    num(row.pl_orbeccen, 4),
    num(row.pl_orbincl, 3),
    num(row.pl_orblper, 3),
    num(row.pl_tranmid, 6),
    num(row.pl_rade, 3),
    num(row.pl_bmasse, 3),
    row.pl_bmassprov || null,
    num(row.pl_eqt, 0),
    row.disc_year ?? null,
    row.discoverymethod || null,
    row.tran_flag === 1,
  ])
}

const out = {
  source: 'NASA Exoplanet Archive, Planetary Systems Composite Parameters (pscomppars)',
  acknowledgement:
    'This research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with the National Aeronautics and Space Administration under the Exoplanet Exploration Program.',
  fetched: new Date().toISOString().slice(0, 10),
  maxLightYears: 100,
  planetFields: [
    'letter', 'name', 'periodDays', 'aAU', 'e', 'inclinationDeg', 'omegaDeg', 'transitMidBJD',
    'radiusEarth', 'massEarth', 'massKind', 'eqTempK', 'discoveryYear', 'discoveryMethod', 'transiting',
  ],
  systems: [...systems.values()],
}
writeFileSync(new URL('../public/data/exoplanets.json', import.meta.url), JSON.stringify(out))
console.log(`행성 ${rows.length - stats.skipped}개, 항성계 ${systems.size}개`, stats)
