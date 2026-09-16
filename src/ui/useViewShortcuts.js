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
  Escape: (s) => s.clearSelection(),
}

export function useViewShortcuts() {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || isTyping(document.activeElement)) return
      const action = ACTIONS[event.code]
      if (!action) return
      action(useSimStore.getState())
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
