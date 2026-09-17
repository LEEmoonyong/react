import { horizontalPosition, makeObserver } from '../astro/observer.js'
import { SKY_OBJECT_IDS } from '../sim/groundState.js'
import { simClock } from '../sim/simClock.js'
import { useSimStore } from '../store/useSimStore.js'

/**
 * 천체 목록·검색·G 키에서 천체를 고른다.
 * 지표면 관측 중이고 하늘에 그리는 천체(해·달·행성)면 그쪽 하늘을 보고, 아니면 궤도 모드로 날아간다.
 */
export function focusBody(id) {
  const state = useSimStore.getState()
  if (state.cameraMode === 'ground' && SKY_OBJECT_IDS.includes(id)) {
    const { altitude, azimuth } = horizontalPosition(id, simClock.jdUT, makeObserver(state.observerSite))
    state.lookAtSky(azimuth, altitude)
    state.select(id)
    return
  }
  // 지표면 관측 중에 별을 고르면 궤도 모드로 돌아가 날아간다 (OrbitCameraRig)
  state.goto(id)
}
