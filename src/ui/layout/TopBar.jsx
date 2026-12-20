import { useEffect, useRef, useState } from 'react'
import { useSimStore } from '../../store/useSimStore.js'
import { TOURS } from '../../tours/tours.js'
import { blurOnPointerUp } from '../common/blurOnPointerUp.js'
import SearchBox from '../search/SearchBox.jsx'

// 화면 위쪽 막대: 천체 목록, 검색, 카메라 모드, 투어, 도움말, 출처

function TourMenu() {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const startTour = useSimStore((state) => state.startTour)

  useEffect(() => {
    if (!open) return
    const onDown = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [open])

  return (
    <div className="menu" ref={root}>
      <button
        type="button"
        className={`bar-button ${open ? 'is-active' : ''}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onPointerUp={blurOnPointerUp}
      >
        가이드 투어 ▾
      </button>
      {open && (
        <ul className="menu-list">
          {TOURS.map((tour) => (
            <li key={tour.id}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  startTour(tour.id)
                }}
              >
                <strong>{tour.title}</strong>
                <span>{tour.summary}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function TopBar() {
  const sidebarOpen = useSimStore((state) => state.sidebarOpen)
  const searchOpen = useSimStore((state) => state.searchOpen)
  const cameraMode = useSimStore((state) => state.cameraMode)
  const { toggleSidebar, setSearchOpen, setCameraMode, openDialog } = useSimStore.getState()

  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <button
          type="button"
          className={`bar-button icon ${sidebarOpen ? 'is-active' : ''}`}
          onClick={toggleSidebar}
          onPointerUp={blurOnPointerUp}
          aria-label="천체 목록"
          title="천체 목록"
        >
          ☰
        </button>
        {searchOpen ? (
          <SearchBox />
        ) : (
          <button
            type="button"
            className="bar-button search-button"
            onClick={() => setSearchOpen(true)}
            onPointerUp={blurOnPointerUp}
            title="천체 검색 (/)"
          >
            천체 검색 <kbd>/</kbd>
          </button>
        )}
      </div>

      <div className="top-bar-right">
        <div className="segmented camera-modes" role="group" aria-label="카메라 모드">
          <button
            type="button"
            className={cameraMode === 'orbit' ? 'is-active' : ''}
            onClick={() => setCameraMode('orbit')}
            onPointerUp={blurOnPointerUp}
            title="대상 주위로 돌려 보기 (V)"
          >
            궤도
          </button>
          <button
            type="button"
            onClick={() => setCameraMode('fly')}
            onPointerUp={blurOnPointerUp}
            title="WASD와 마우스, 또는 터치 조이스틱으로 날아다니기 (V)"
            className={`fly-mode ${cameraMode === 'fly' ? 'is-active' : ''}`}
          >
            <span className="label-long">자유 </span>비행
          </button>
          <button
            type="button"
            className={cameraMode === 'ground' ? 'is-active' : ''}
            onClick={() => setCameraMode('ground')}
            onPointerUp={blurOnPointerUp}
            title="지구 위 한 곳에서 하늘 보기 (플라네타리움)"
          >
            지표면
          </button>
        </div>
        <TourMenu />
        <button
          type="button"
          className="bar-button lab-button"
          onClick={() => openDialog('lab')}
          onPointerUp={blurOnPointerUp}
          title="나만의 우주선을 만들어 지구에서 발사하기"
        >
          실험실
        </button>
        <button
          type="button"
          className="bar-button"
          onClick={() => openDialog('events')}
          onPointerUp={blurOnPointerUp}
          title="일식·월식, 행성의 충 등 앞으로 일어날 천문 현상"
        >
          <span className="label-long">천문 </span>현상
        </button>
        <button
          type="button"
          className="bar-button icon"
          onClick={() => openDialog('help')}
          onPointerUp={blurOnPointerUp}
          aria-label="사용 안내"
          title="사용 안내 (H)"
        >
          ?
        </button>
        <button
          type="button"
          className="bar-button icon"
          onClick={() => openDialog('about')}
          onPointerUp={blurOnPointerUp}
          aria-label="출처와 계산 방식"
          title="출처와 계산 방식"
        >
          i
        </button>
      </div>
    </header>
  )
}
