import { useCallback, useEffect, useState } from 'react'
import EarthBackdrop from './EarthBackdrop.jsx'
import GuidePage from './GuidePage.jsx'
import './intro.css'
import { GUIDE_PAGES } from './introContent.js'
import StartPage from './StartPage.jsx'
import { useSceneReady } from './useSceneReady.js'

const SEEN_KEY = 'introSeen'
/** 시작 화면의 쪽 번호. 안내 쪽은 0부터 센다 */
const START = -1
/** intro.css의 사라지는 시간과 같다 */
const LEAVE_MS = 700

const readSeen = () => {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return false
  }
}

const writeSeen = () => {
  try {
    localStorage.setItem(SEEN_KEY, '1')
  } catch {
    // 저장소를 쓸 수 없으면 다음에도 처음 온 것으로 본다
  }
}

// 시작 화면 → 소개 → 사용법 → 단축키 → 시뮬레이터. 그동안 시뮬레이터는 뒤에서 준비한다.
export default function Intro({ onDone }) {
  const [page, setPage] = useState(START)
  const [leaving, setLeaving] = useState(false)
  const [seen] = useState(readSeen)
  const { ready, progress } = useSceneReady()

  const enter = useCallback(() => {
    writeSeen()
    setLeaving(true)
  }, [])

  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(onDone, LEAVE_MS)
    return () => clearTimeout(timer)
  }, [leaving, onDone])

  // 시뮬레이터 단축키(window에 걸려 있다)가 뒤에서 눌리지 않게 먼저 받아서 막는다
  useEffect(() => {
    const onKeyDown = (event) => {
      event.stopImmediatePropagation()
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat || leaving) return
      // 버튼에 포커스가 있으면 Enter는 그 버튼을 누른다
      const forward = event.code === 'ArrowRight' || (event.key === 'Enter' && event.target.tagName !== 'BUTTON')
      if (forward) {
        if (page === START && !ready) return
        if (page < GUIDE_PAGES.length - 1) setPage(page + 1)
        else if (event.key === 'Enter') enter()
      } else if (event.code === 'ArrowLeft' && page > START) {
        setPage(page - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [page, ready, leaving, enter])

  return (
    <div className={`intro ${page === START ? '' : 'is-guide'} ${leaving ? 'is-leaving' : ''}`}>
      <EarthBackdrop />
      {page === START ? (
        <StartPage ready={ready} progress={progress} seen={seen} onNext={() => setPage(0)} onEnter={enter} />
      ) : (
        <GuidePage index={page} onGo={setPage} onEnter={enter} />
      )}
    </div>
  )
}
