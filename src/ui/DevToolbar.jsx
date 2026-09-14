import { useSimStore } from '../store/useSimStore.js'

// 2단계 확인용 임시 조작판. 10단계에서 제대로 된 UI로 바뀐다.
export default function DevToolbar() {
  const { scaleMode, showOrbits, setScaleMode, toggleOrbits } = useSimStore()

  return (
    <div className="dev-toolbar">
      <button
        type="button"
        onClick={() => setScaleMode(scaleMode === 'educational' ? 'real' : 'educational')}
      >
        스케일: {scaleMode === 'educational' ? '교육용' : '실제'}
      </button>
      <button type="button" onClick={toggleOrbits}>
        궤도선: {showOrbits ? '켬' : '끔'}
      </button>
    </div>
  )
}
