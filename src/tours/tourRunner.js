import { jdFromDate } from '../astro/time.js'
import { bodyPositions } from '../sim/bodyPositions.js'
import { updateScenePositions } from '../sim/scenePositions.js'
import { simClock } from '../sim/simClock.js'
import { useSimStore } from '../store/useSimStore.js'

// 투어 단계 하나를 적용한다: 표시 설정 → 시간 → 오버레이·선택 → 카메라 순서.
// 카메라 방향(예: 태양과 직각인 옆)은 옮긴 시각의 천체 위치로 정해야 하므로, 자동 비행을 요청하기 전에
// 천체 위치를 바로 다시 계산한다 (다음 프레임까지 기다리면 이전 날짜의 위치로 방향이 정해진다).

export function applyTourStep(step, { store = useSimStore, clock = simClock, nowJdUT = jdFromDate(new Date()) } = {}) {
  const state = store.getState()

  if (step.display) state.applyDisplay(step.display)

  if (step.time) {
    const { at, rate } = step.time
    if (at) clock.jumpTo(at(nowJdUT), { pause: true })
    if (rate) clock.setRate(rate)
    else clock.pause()
  }

  if ('overlay' in step) state.setOverlay(step.overlay)
  if ('select' in step) state.select(step.select)

  if (step.camera) {
    updateScenePositions(clock.jdTT, store.getState().scaleMode, bodyPositions)
    // view가 함수면 지금 불러온 자료(근처 항성 위치 등)로 계산한다
    const view = typeof step.camera.view === 'function' ? step.camera.view(store.getState()) : step.camera.view
    state.goto(step.camera.id, { select: false, view: view ?? null })
  }
}

// 투어가 끝나면 되돌릴 표시 설정
const RESTORE_KEYS = [
  'scaleMode',
  'showOrbits',
  'showLabels',
  'showConstellations',
  'showGrid',
  'showCelestialLines',
  'showAxes',
  'realisticLight',
  'showAsteroidBelt',
  'showNearEarth',
  'showKuiperBelt',
  'showSpacecraftPaths',
  'showHeliosphere',
  'showNearbyStars',
  'showGalaxy',
  'showGalacticGrid',
  'showExoplanets',
]

export function snapshotDisplay(state) {
  return Object.fromEntries(RESTORE_KEYS.map((key) => [key, state[key]]))
}
