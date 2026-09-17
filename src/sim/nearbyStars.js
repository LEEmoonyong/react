import { Constellation } from 'astronomy-engine'
import { useSyncExternalStore } from 'react'
import { habitableZone, parsePlanet, skyBasis } from '../astro/exoplanets.js'
import { SUN_ABSOLUTE_MAGNITUDE, parseStar, roughRadiusSolar } from '../astro/stars.js'
import { sceneRadius, toScene } from './scale.js'

// 근처 항성 목록(public/data/nearby-stars.json)과 외계행성 목록(public/data/exoplanets.json)을 한 번 불러와 두고,
// 스케일 모드별 씬 좌표를 캐시한다. 별은 움직이지 않으므로(J2000 위치) 스케일이 바뀔 때만 다시 계산한다.
// HYG에 없는 행성 주인 별(TRAPPIST-1 등)은 외계행성 목록의 위치로 별 목록에 더한다.

const SOLAR_RADIUS_KM = 695_700
const DEG = Math.PI / 180

let state = {
  stars: null,
  byKey: new Map(),
  hips: new Set(),
  systems: [],
  systemByStarKey: new Map(),
  systemById: new Map(),
  planetByKey: new Map(),
}
const listeners = new Set()
let loading = null

const fetchJson = (name) =>
  fetch(`${import.meta.env.BASE_URL}data/${name}`).then((response) => {
    if (!response.ok) throw new Error(`${name}을(를) 불러오지 못했습니다 (${response.status})`)
    return response.json()
  })

/** 표면 온도(K) → B−V 색지수 (Ballesteros 2012 식을 이분법으로 거꾸로 푼다) */
export function temperatureToBv(teff) {
  const temperature = (bv) => 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62))
  let lo = -0.4
  let hi = 2.0
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (temperature(mid) > teff) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** HYG에 없는 주인 별 → 별 목록 행 (fields 순서는 stars.js의 FIELDS) */
export function hostStarRow(system) {
  const dec = system.dec * DEG
  const ra = system.ra * DEG
  const d = system.distPc
  const luminosity = system.logLum !== null ? 10 ** system.logLum : null
  const absmag =
    system.vmag !== null ? system.vmag - 5 * Math.log10(d / 10) : SUN_ABSOLUTE_MAGNITUDE - 2.5 * Math.log10(luminosity ?? 0.001)
  return [
    `x-${system.id}`,
    null,
    system.host,
    null,
    null,
    Constellation(system.ra / 15, system.dec).symbol,
    d * Math.cos(dec) * Math.cos(ra),
    d * Math.cos(dec) * Math.sin(ra),
    d * Math.sin(dec),
    absmag,
    system.vmag,
    system.teff ? temperatureToBv(system.teff) : null,
    system.spect,
    luminosity,
  ]
}

/** 두 목록을 합쳐 상태를 만든다 (테스트에서도 쓴다) */
export function buildNearbyState(starJson, exoplanetJson) {
  const exoSystems = exoplanetJson?.systems ?? []
  const stars = [...starJson.stars, ...exoSystems.filter((system) => system.starId === null).map(hostStarRow)]
    .map(parseStar)
    .sort((a, b) => a.distanceAU - b.distanceAU)
  const byKey = new Map(stars.map((star) => [star.key, star]))

  const systems = []
  for (const raw of exoSystems) {
    const starKey = raw.starId === null ? `star:x-${raw.id}` : `star:${raw.starId}`
    const star = byKey.get(starKey)
    if (!star) continue
    const luminosity = raw.logLum !== null ? 10 ** raw.logLum : (star.lum ?? null)
    const system = {
      ...raw,
      starKey,
      luminosity,
      habitableZone: luminosity ? habitableZone(luminosity, raw.teff ?? 5780) : null,
      basis: skyBasis(star.position),
    }
    system.planets = raw.planets.map((row) => parsePlanet(row, system)).filter((planet) => planet.aAU)
    systems.push(system)
  }
  return {
    stars,
    byKey,
    hips: new Set(stars.filter((star) => star.hip).map((star) => star.hip)),
    systems,
    systemByStarKey: new Map(systems.map((system) => [system.starKey, system])),
    systemById: new Map(systems.map((system) => [system.id, system])),
    planetByKey: new Map(systems.flatMap((system) => system.planets.map((planet) => [planet.key, planet]))),
  }
}

export function loadNearbyStars() {
  loading ??= Promise.all([
    fetchJson('nearby-stars.json'),
    // 외계행성 목록을 못 불러와도 별은 보여 준다
    fetchJson('exoplanets.json').catch((error) => {
      console.warn(error.message)
      return null
    }),
  ])
    .then(([starJson, exoplanetJson]) => {
      state = buildNearbyState(starJson, exoplanetJson)
      for (const listener of listeners) listener()
    })
    .catch((error) => {
      loading = null
      console.warn(error.message)
    })
  return loading
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** { stars, byKey, hips, systems, systemByStarKey, planetByKey } — 불러오기 전에는 stars가 null */
export function useNearbyStars() {
  return useSyncExternalStore(subscribe, () => state)
}

export function getNearbyStars() {
  return state
}

export const isStarKey = (id) => typeof id === 'string' && id.startsWith('star:')
export const isPlanetKey = (id) => typeof id === 'string' && id.startsWith('planet:')

// 스케일 모드별 캐시: 씬 좌표와 충돌·속도 계산용 구
const cache = new Map()

function sceneData(scaleMode) {
  const { stars } = state
  if (!stars) return null
  let entry = cache.get(scaleMode)
  if (!entry || entry.stars !== stars) {
    const spheres = stars.map((star) => ({
      id: star.key,
      parent: null,
      center: toScene(star.position, scaleMode),
      radius: sceneRadius(roughRadiusSolar(star.lum) * SOLAR_RADIUS_KM, scaleMode),
    }))
    entry = { stars, spheres, byKey: new Map(spheres.map((sphere) => [sphere.id, sphere])) }
    cache.set(scaleMode, entry)
  }
  return entry
}

/** 별의 씬 좌표 (없으면 null) */
export function starScenePosition(key, scaleMode) {
  return sceneData(scaleMode)?.byKey.get(key)?.center ?? null
}

/** 별의 씬 반지름 */
export function starSceneRadius(key, scaleMode) {
  return sceneData(scaleMode)?.byKey.get(key)?.radius ?? 0
}

/** 비행 속도·충돌 계산용 구 목록 (불러오기 전에는 빈 배열) */
export function starSpheres(scaleMode) {
  return sceneData(scaleMode)?.spheres ?? []
}
