import { horizontalPosition, makeObserver } from '../../astro/observer.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { focusBody } from '../focusBody.js'

// 천문 현상 달력에서 한 건을 골랐을 때: 그 시각으로 시간을 옮기고, 관측지 하늘에 떠 있으면
// 지표면 관측 모드로 그쪽을 본다. 떠 있지 않으면 궤도 모드에서 그 천체로 날아간다.

const ECLIPSE_RATE = 60 // 일식·월식은 1분/초로 재생해 진행이 보이게 한다

export function showEvent(event, site) {
  const state = useSimStore.getState()
  simClock.jumpTo(event.jdUT, { pause: true })
  if (event.type === 'lunarEclipse' || event.type === 'solarEclipse') simClock.setRate(ECLIPSE_RATE)
  state.closeDialog()
  const { altitude } = horizontalPosition(event.bodyId, event.jdUT, makeObserver(site))
  if (altitude > 0) {
    state.setCameraMode('ground')
    focusBody(event.bodyId)
  } else {
    state.setCameraMode('orbit')
    state.goto(event.bodyId)
  }
}
