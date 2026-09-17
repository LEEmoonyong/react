import { useEffect } from 'react'
import { useSimStore } from '../../store/useSimStore.js'

const SEEN_KEY = 'helpSeen'

/** 처음 방문했으면 도움말을 한 번 연다 */
export function useFirstVisitHelp() {
  useEffect(() => {
    try {
      if (localStorage.getItem(SEEN_KEY)) return
      localStorage.setItem(SEEN_KEY, '1')
    } catch {
      return // 저장소를 쓸 수 없으면 매번 띄우지 않는다
    }
    useSimStore.getState().openDialog('help')
  }, [])
}
