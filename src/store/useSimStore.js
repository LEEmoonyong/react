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

  /** 카메라 모드: orbit(대상 주위 회전) | fly(자유 비행) */
  cameraMode: 'orbit',
  /** 자유 비행 시점 방식: true면 수평 고정(롤 없음), false면 6DOF(Q/E 롤) */
  horizonLock: true,
  invertY: false,
  /** 자유 비행 속도 단계 (휠로 1.25배씩) */
  speedLevel: 1,

  /** 정보 패널에 보이는 천체 */
  selectedId: null,
  /** 마우스를 올린 천체 (궤도선 강조) */
  hoveredId: null,
  /** 카메라가 따라가는 천체 */
  followId: null,
  /** 자동 비행 요청. seq가 바뀔 때마다 비행을 새로 시작한다 */
  gotoRequest: null,

  setScaleMode: (scaleMode) => set({ scaleMode }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  toggleCameraMode: () => set((state) => ({ cameraMode: state.cameraMode === 'fly' ? 'orbit' : 'fly' })),
  toggleHorizonLock: () => set((state) => ({ horizonLock: !state.horizonLock })),
  setSpeedLevel: (speedLevel) => set({ speedLevel }),
  // 휠·+/- 키: 한 단계에 ×1.25, 0.001~1000 범위
  stepSpeedLevel: (steps) =>
    set((state) => ({ speedLevel: Math.min(Math.max(state.speedLevel * 1.25 ** steps, 1e-3), 1e3) })),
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
