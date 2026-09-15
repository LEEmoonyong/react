import { useEffect } from 'react'
import { simClock } from '../../sim/simClock.js'
import { indexToRate, rateToIndex } from './speedScale.js'

// 키는 event.code로 판별한다. event.key는 한글 입력 상태에서 다른 값이 들어온다.
const isTyping = (el) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)

export function useTimeShortcuts({ onOpenDialog }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      if (isTyping(document.activeElement)) return

      switch (event.code) {
        case 'KeyP':
          simClock.togglePaused()
          break
        case 'BracketLeft':
          simClock.setRate(indexToRate(rateToIndex(simClock.rate) - 1))
          break
        case 'BracketRight':
          simClock.setRate(indexToRate(rateToIndex(simClock.rate) + 1))
          break
        case 'KeyM':
          simClock.setRate(0)
          break
        case 'KeyN':
          simClock.lockRealtime()
          break
        case 'KeyT':
          onOpenDialog()
          break
        default:
          return
      }
      event.preventDefault()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onOpenDialog])
}
