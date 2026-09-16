import { useSimStore } from '../../store/useSimStore.js'

// 천체를 한 번 클릭하면 선택(정보 패널), 두 번 클릭하면 그 천체로 이동한다.
// 선택하자마자 정보 패널이 열리면 화면 오른쪽 천체의 두 번째 클릭이 패널에 떨어지므로,
// 한 번 클릭은 더블클릭 판정 시간만큼 기다렸다가 선택한다.
const DOUBLE_CLICK_MS = 250
const CLICK_TOLERANCE_PX = 4
let pendingSelect = null

export function selectSoon(id) {
  clearTimeout(pendingSelect)
  pendingSelect = setTimeout(() => useSimStore.getState().select(id), DOUBLE_CLICK_MS)
}

export function gotoNow(id) {
  clearTimeout(pendingSelect)
  useSimStore.getState().goto(id)
}

export function bodyPointerHandlers(id) {
  return {
    onClick: (event) => {
      // 카메라를 끌어서 돌린 뒤 손을 뗀 것은 클릭으로 보지 않는다
      if (event.delta > CLICK_TOLERANCE_PX) return
      // 자유 비행에서 마우스가 잠겨 있으면 조준점으로 고른다 (FreeFlyControls)
      if (document.pointerLockElement) return
      event.stopPropagation()
      selectSoon(id)
    },
    onDoubleClick: (event) => {
      event.stopPropagation()
      gotoNow(id)
    },
    onPointerOver: (event) => {
      event.stopPropagation()
      useSimStore.getState().setHovered(id)
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      useSimStore.getState().setHovered(null)
      document.body.style.cursor = ''
    },
  }
}
