import { create } from 'zustand'
import { DEFAULT_DESIGN, EMPTY_DESIGN } from './mission.js'

// 만드는 중인 설계와 발사 기록. 브라우저에 저장해 다음에 열어도 남는다.

const STORAGE_KEY = 'shipLab'
const MAX_MISSIONS = 40

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (!saved || !Array.isArray(saved.missions)) return {}
    const missions = saved.missions.filter((m) => m?.id && m.design && m.plan && m.outcome)
    // 예전에는 처음 열 때 설계를 미리 채워 두었다. 이름도 짓지 않은 그런 설계는 버리고 빈 상태에서 시작한다
    const untouched = !saved.version && !saved.design?.name?.trim()
    const design = saved.design && !untouched && {
      ...DEFAULT_DESIGN,
      ...saved.design,
      style: { ...DEFAULT_DESIGN.style, ...saved.design.style },
    }
    return { missions, ...(design ? { design } : {}) }
  } catch {
    return {} // 저장소를 쓸 수 없거나 내용이 깨졌으면 새로 시작한다
  }
}

/**
 * 발사한 임무:
 * { id, design, plan, outcome: {success, endJd, risk}, probability, stats, revealed }
 * revealed는 결과가 드러났는지 (시뮬레이션 시각이 outcome.endJd를 지났는지)
 */
export const useLabStore = create((set) => ({
  design: structuredClone(EMPTY_DESIGN),
  missions: [],
  ...load(),
  /** 비행 안내판이 보여 주는 임무 */
  activeId: null,
  /** 방금 결과가 드러나 곧 사라질 임무 */
  leavingId: null,
  /** 시간 흐름을 단계에 맞춰 자동으로 조절 */
  autoPace: false,
  /** 실험실에서 열려 있는 탭 */
  tab: 'build',

  setTab: (tab) => set({ tab }),
  setDesign: (design) => set({ design }),
  patchDesign: (changes) => set((state) => ({ design: { ...state.design, ...changes } })),
  patchStyle: (changes) => set((state) => ({ design: { ...state.design, style: { ...state.design.style, ...changes } } })),
  addMission: (mission) =>
    set((state) => ({ missions: [mission, ...state.missions].slice(0, MAX_MISSIONS), activeId: mission.id, autoPace: true })),
  reveal: (id) =>
    set((state) => ({ leavingId: id, missions: state.missions.map((m) => (m.id === id && !m.revealed ? { ...m, revealed: true } : m)) })),
  removeMission: (id) =>
    set((state) => ({
      missions: state.missions.filter((m) => m.id !== id),
      ...(state.activeId === id ? { activeId: null, autoPace: false } : {}),
    })),
  setActive: (activeId) => set({ activeId, autoPace: false }),
  setAutoPace: (autoPace) => set({ autoPace }),
}))

let saveTimer = null
useLabStore.subscribe((state, previous) => {
  if (state.design === previous.design && state.missions === previous.missions) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      const { design, missions } = useLabStore.getState()
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, design, missions }))
    } catch {
      // 저장 공간이 없어도 지금 실행 중에는 계속 쓸 수 있다
    }
  }, 300)
})

/** 엔진별로 지금까지 결과가 드러난 발사 횟수. 많이 쏜 엔진일수록 고장이 준다 */
export function engineExperience(missions) {
  const counts = {}
  for (const mission of missions) {
    if (!mission.revealed) continue
    for (const engine of new Set(mission.design.stages.map((stage) => stage.engine))) counts[engine] = (counts[engine] ?? 0) + 1
  }
  return counts
}

export const SHIP_PREFIX = 'ship:'
export const isShipKey = (id) => typeof id === 'string' && id.startsWith(SHIP_PREFIX)

/** 씬에 둘 임무인지. 끝난 임무는 다시 보는 중이거나 막 끝났을 때만 나온다 */
export const onStage = (mission, { activeId, leavingId }) => !mission.revealed || mission.id === activeId || mission.id === leavingId

export const missionOf = (key) => useLabStore.getState().missions.find((m) => m.id === key)
