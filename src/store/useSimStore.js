import { create } from 'zustand'

// 화면 설정 상태. 시뮬레이션 시각은 3단계에서 별도의 가변 시계로 다룬다.
export const useSimStore = create((set) => ({
  scaleMode: 'educational',
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  showOrbits: true,
  setScaleMode: (scaleMode) => set({ scaleMode }),
  setTimeZone: (timeZone) => set({ timeZone }),
  toggleOrbits: () => set((state) => ({ showOrbits: !state.showOrbits })),
}))
