import { useSyncExternalStore } from 'react'

// 자유 비행 HUD에 보여 줄 상태. FreeFlyControls가 프레임마다 쓰고, HUD는 10 Hz로 구독한다.
export const flightState = {
  referenceId: null,
  nearestId: null,
  surfaceDistance: 0,
  speed: 0,
  pointerLocked: false,
  /** 고른 천체 쪽으로 방향을 돌리는 중 */
  aiming: false,
}

const listeners = new Set()
let snapshot = { ...flightState }
let lastPublishMs = 0

export function publishFlight() {
  snapshot = { ...flightState }
  for (const listener of listeners) listener()
}

export function publishFlightThrottled(nowMs, intervalMs = 100) {
  if (nowMs - lastPublishMs < intervalMs) return
  lastPublishMs = nowMs
  publishFlight()
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const getSnapshot = () => snapshot

export function useFlightState() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
