import { useEffect } from 'react'
import { useSimStore } from '../store/useSimStore.js'

// 표시 토글 단축키. event.code로 판별해 한글 입력 상태에서도 동작한다.
const isTyping = (el) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)

const ACTIONS = {
  KeyO: 'toggleOrbits',
  KeyK: 'toggleConstellations',
  KeyB: 'toggleGrid',
}

export function useViewShortcuts() {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || isTyping(document.activeElement)) return
      const action = ACTIONS[event.code]
      if (!action) return
      useSimStore.getState()[action]()
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
