import { useSyncExternalStore } from 'react'
import { getClockSnapshot, subscribeClock } from '../../sim/simClock.js'

/** 시계 상태를 10 Hz 정도로 구독한다 (갱신은 SimulationDriver가 알린다) */
export function useClock() {
  return useSyncExternalStore(subscribeClock, getClockSnapshot, getClockSnapshot)
}
