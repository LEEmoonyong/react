import { useSyncExternalStore } from 'react'
import { parseStar, roughRadiusSolar } from '../astro/stars.js'
import { sceneRadius, toScene } from './scale.js'

// 근처 항성 목록(public/data/nearby-stars.json)을 한 번 불러와 두고, 스케일 모드별 씬 좌표를 캐시한다.
// 별은 움직이지 않으므로(J2000 위치) 스케일이 바뀔 때만 다시 계산한다.

const SOLAR_RADIUS_KM = 695_700

let state = { stars: null, byKey: new Map(), hips: new Set() }
const listeners = new Set()
let loading = null

export function loadNearbyStars() {
  loading ??= fetch(`${import.meta.env.BASE_URL}data/nearby-stars.json`)
    .then((response) => {
      if (!response.ok) throw new Error(`근처 항성 목록을 불러오지 못했습니다 (${response.status})`)
      return response.json()
    })
    .then((json) => {
      const stars = json.stars.map(parseStar)
      state = {
        stars,
        byKey: new Map(stars.map((star) => [star.key, star])),
        hips: new Set(stars.filter((star) => star.hip).map((star) => star.hip)),
      }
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

/** { stars, byKey, hips } — 불러오기 전에는 stars가 null */
export function useNearbyStars() {
  return useSyncExternalStore(subscribe, () => state)
}

export function getNearbyStars() {
  return state
}

export const isStarKey = (id) => typeof id === 'string' && id.startsWith('star:')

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
