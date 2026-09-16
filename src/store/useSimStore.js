import { create } from 'zustand'

// 화면 설정 상태. 시뮬레이션 시각은 sim/simClock.js의 가변 시계가 다룬다.
export const useSimStore = create((set) => ({
  scaleMode: 'educational',
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  showOrbits: true,
  showConstellations: true,
  showGrid: true,
  showCelestialLines: true,
  showAxes: false,
  realisticLight: false,
  /** 확인용 임시 시점 이동 대상 (7단계에서 선택·자동 비행으로 바뀐다) */
  focusBodyId: null,
  setScaleMode: (scaleMode) => set({ scaleMode }),
  setTimeZone: (timeZone) => set({ timeZone }),
  setFocusBodyId: (focusBodyId) => set({ focusBodyId }),
  toggleOrbits: () => set((state) => ({ showOrbits: !state.showOrbits })),
  toggleConstellations: () => set((state) => ({ showConstellations: !state.showConstellations })),
  toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),
  toggleCelestialLines: () => set((state) => ({ showCelestialLines: !state.showCelestialLines })),
  toggleAxes: () => set((state) => ({ showAxes: !state.showAxes })),
  toggleRealisticLight: () => set((state) => ({ realisticLight: !state.realisticLight })),
}))
