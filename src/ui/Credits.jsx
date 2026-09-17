import { useSimStore } from '../store/useSimStore.js'

// CC BY 4.0 텍스처는 앱 안에 출처를 밝혀야 한다. 자세한 목록은 "출처와 계산 방식" 창에 있다.
export default function Credits() {
  const openDialog = useSimStore((state) => state.openDialog)
  return (
    <div className="credits">
      텍스처 © Solar System Scope (CC BY 4.0) ·{' '}
      <button type="button" onClick={() => openDialog('about')}>
        출처 전체 보기
      </button>
    </div>
  )
}
