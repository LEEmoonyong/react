import { create } from 'zustand'

// 화면 설정과 선택 상태. 시뮬레이션 시각은 sim/simClock.js의 가변 시계가 다룬다.
export const useSimStore = create((set) => ({
  scaleMode: 'educational',
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',

  showOrbits: true,
  showLabels: true,
  showConstellations: true,
  showGrid: true,
  showCelestialLines: true,
  showAxes: false,
  realisticLight: false,

  /** 정보 패널에 보이는 천체 */
  selectedId: null,
  /** 마우스를 올린 천체 (궤도선 강조) */
  hoveredId: null,
  /** 카메라가 따라가는 천체 */
  followId: null,
  /** 자동 비행 요청. seq가 바뀔 때마다 비행을 새로 시작한다 */
  gotoRequest: null,

  setScaleMode: (scaleMode) => set({ scaleMode }),
  setTimeZone: (timeZone) => set({ timeZone }),

  select: (id) => set({ selectedId: id }),
  clearSelection: () => set({ selectedId: null, followId: null }),
  setHovered: (hoveredId) => set({ hoveredId }),
  setFollowId: (followId) => set({ followId }),
  goto: (id) =>
    set((state) => ({ selectedId: id, gotoRequest: { id, seq: (state.gotoRequest?.seq ?? 0) + 1 } })),

  toggleOrbits: () => set((state) => ({ showOrbits: !state.showOrbits })),
  toggleLabels: () => set((state) => ({ showLabels: !state.showLabels })),
  toggleConstellations: () => set((state) => ({ showConstellations: !state.showConstellations })),
  toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),
  toggleCelestialLines: () => set((state) => ({ showCelestialLines: !state.showCelestialLines })),
  toggleAxes: () => set((state) => ({ showAxes: !state.showAxes })),
  toggleRealisticLight: () => set((state) => ({ realisticLight: !state.realisticLight })),
}))
