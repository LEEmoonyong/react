import { useEffect } from 'react'
import { useSimStore } from '../store/useSimStore.js'

// 표시·선택 단축키. event.code로 판별해 한글 입력 상태에서도 동작한다.
const isTyping = (el) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)

const ACTIONS = {
  KeyO: (s) => s.toggleOrbits(),
  KeyL: (s) => s.toggleLabels(),
  KeyK: (s) => s.toggleConstellations(),
  KeyB: (s) => s.toggleGrid(),
  KeyG: (s) => s.selectedId && s.goto(s.selectedId),
  KeyV: (s) => s.toggleCameraMode(),
  Escape: (s) => s.clearSelection(),
}

// 자유 비행 속도 단계 (+/-, 숫자패드 포함)
const SPEED_STEPS = { Equal: 1, NumpadAdd: 1, Minus: -1, NumpadSubtract: -1 }

export function useViewShortcuts() {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || isTyping(document.activeElement)) return
      const state = useSimStore.getState()
      if (event.code in SPEED_STEPS) {
        if (state.cameraMode !== 'fly') return
        state.stepSpeedLevel(SPEED_STEPS[event.code])
        event.preventDefault()
        return
      }
      const action = ACTIONS[event.code]
      if (!action) return
      action(state)
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
