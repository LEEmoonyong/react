import { useEffect, useRef } from 'react'
import { useSimStore } from '../../store/useSimStore.js'
import { applyTourStep, snapshotDisplay } from '../../tours/tourRunner.js'
import { tourById } from '../../tours/tours.js'
import { blurOnPointerUp } from '../common/blurOnPointerUp.js'

// 가이드 투어 진행 창. 단계가 바뀔 때마다 시간·표시·카메라를 그 단계대로 맞춘다.
// 투어를 마치면 시작 전의 표시 설정으로 되돌린다 (시각은 그대로 두어 이어서 살펴볼 수 있게 한다).
export default function TourPanel() {
  const tour = useSimStore((state) => state.tour)
  const saved = useRef(null)

  const id = tour?.id ?? null
  const step = tour?.step ?? 0

  useEffect(() => {
    if (!id) return undefined
    saved.current = snapshotDisplay(useSimStore.getState())
    return () => {
      if (saved.current) useSimStore.getState().applyDisplay(saved.current)
      saved.current = null
    }
  }, [id])

  useEffect(() => {
    if (!id) return
    const current = tourById(id)?.steps[step]
    if (current) applyTourStep(current)
  }, [id, step])

  if (!tour) return null
  const data = tourById(tour.id)
  if (!data) return null

  const { setTourStep, endTour } = useSimStore.getState()
  const last = step === data.steps.length - 1
  const current = data.steps[step]

  return (
    <aside className="tour-panel" aria-label={`가이드 투어: ${data.title}`} aria-live="polite">
      <header>
        <span className="tour-name">{data.title}</span>
        <button type="button" className="tour-close" onClick={endTour} aria-label="투어 끝내기" title="투어 끝내기">
          ✕
        </button>
      </header>
      <h2>{current.title}</h2>
      {current.text.split('\n\n').map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {last && <p className="tour-hint">태양시 고정하기(N)를 누르면 지금 시각으로 돌아옵니다.</p>}
      <footer>
        <span className="tour-progress">
          {step + 1} / {data.steps.length}
        </span>
        <button type="button" disabled={step === 0} onClick={() => setTourStep(step - 1)} onPointerUp={blurOnPointerUp}>
          이전
        </button>
        {last ? (
          <button type="button" className="is-primary" onClick={endTour} onPointerUp={blurOnPointerUp}>
            마치기
          </button>
        ) : (
          <button type="button" className="is-primary" onClick={() => setTourStep(step + 1)} onPointerUp={blurOnPointerUp}>
            다음
          </button>
        )}
      </footer>
    </aside>
  )
}
