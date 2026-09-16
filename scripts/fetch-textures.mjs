// Solar System Scope 텍스처를 받아 WebP로 변환해 public/textures/ 에 저장한다.
// https://www.solarsystemscope.com/textures/ — CC BY 4.0 (앱 안에 출처 표기 필요)
//
// GPU 메모리를 아끼기 위해 가까이서 자주 보는 지구 텍스처만 2048px, 나머지는 1024px로 줄인다.
// (2048×1024 RGBA 텍스처는 밉맵을 포함해 약 11MB의 GPU 메모리를 쓴다)
//
// 실행: node scripts/fetch-textures.mjs

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const BASE = 'https://www.solarsystemscope.com/textures/download'
const REFERER = 'https://www.solarsystemscope.com/textures/'
const CACHE = new URL('../node_modules/.cache/solar-textures/', import.meta.url)
const OUT = new URL('../public/textures/', import.meta.url)

const TEXTURES = [
  { source: '2k_sun.jpg', output: 'sun.webp', width: 1024 },
  { source: '2k_mercury.jpg', output: 'mercury.webp', width: 1024 },
  { source: '2k_venus_atmosphere.jpg', output: 'venus.webp', width: 1024 },
  { source: '2k_earth_daymap.jpg', output: 'earth_day.webp', width: 2048 },
  { source: '2k_earth_nightmap.jpg', output: 'earth_night.webp', width: 2048 },
  { source: '2k_earth_clouds.jpg', output: 'earth_clouds.webp', width: 2048 },
  { source: '2k_earth_specular_map.tif', output: 'earth_specular.webp', width: 1024 },
  { source: '2k_moon.jpg', output: 'moon.webp', width: 1024 },
  { source: '2k_mars.jpg', output: 'mars.webp', width: 1024 },
  { source: '2k_jupiter.jpg', output: 'jupiter.webp', width: 1024 },
  { source: '2k_saturn.jpg', output: 'saturn.webp', width: 1024 },
  { source: '2k_saturn_ring_alpha.png', output: 'saturn_ring.webp', width: null },
  { source: '2k_uranus.jpg', output: 'uranus.webp', width: 1024 },
  { source: '2k_neptune.jpg', output: 'neptune.webp', width: 1024 },
]

async function download(name) {
  const cached = new URL(name, CACHE)
  try {
    return await readFile(cached)
  } catch {
    // 캐시에 없으면 받는다
  }
  // 이 사이트는 Referer가 없으면 파일 대신 HTML 페이지를 돌려준다
  const response = await fetch(`${BASE}/${name}`, { headers: { Referer: REFERER } })
  const type = response.headers.get('content-type') ?? ''
  if (!response.ok || !type.startsWith('image/')) {
    throw new Error(`${name}: HTTP ${response.status}, ${type}`)
  }
  const buffer = Buffer.from(await response.arrayBuffer())
  await writeFile(cached, buffer)
  return buffer
}

await mkdir(CACHE, { recursive: true })
await mkdir(OUT, { recursive: true })

let total = 0
for (const { source, output, width } of TEXTURES) {
  const input = await download(source)
  let image = sharp(input)
  if (width) image = image.resize({ width, height: width / 2, fit: 'fill' })
  const buffer = await image.webp({ quality: 88, alphaQuality: 100 }).toBuffer()
  await writeFile(new URL(output, OUT), buffer)
  const { width: w, height: h } = await sharp(buffer).metadata()
  total += buffer.length
  console.log(`${output.padEnd(20)} ${w}x${h}  ${(buffer.length / 1024).toFixed(0)} KB  (원본 ${(input.length / 1024).toFixed(0)} KB)`)
}
console.log(`합계 ${(total / 1024 / 1024).toFixed(2)} MB`)

await writeFile(
  new URL('CREDITS.md', OUT),
  [
    '# 텍스처 출처',
    '',
    '`scripts/fetch-textures.mjs`가 생성한다.',
    '',
    '- 행성·태양·달 텍스처: [Solar System Scope](https://www.solarsystemscope.com/textures/)',
    '  — Creative Commons Attribution 4.0 International (CC BY 4.0)',
    '  - 원본 2k 텍스처를 WebP로 변환하고, 지구를 뺀 나머지는 1024×512로 줄였다.',
    '',
  ].join('\n'),
)
