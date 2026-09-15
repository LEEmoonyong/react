import { useSimStore } from '../store/useSimStore.js'
import { useViewShortcuts } from './useViewShortcuts.js'

// 확인용 임시 조작판. 10단계에서 제대로 된 UI로 바뀐다.
export default function DevToolbar() {
  const state = useSimStore()
  useViewShortcuts()

  const toggles = [
    ['궤도선', state.showOrbits, state.toggleOrbits, 'O'],
    ['별자리', state.showConstellations, state.toggleConstellations, 'K'],
    ['그리드', state.showGrid, state.toggleGrid, 'B'],
    ['기준선', state.showCelestialLines, state.toggleCelestialLines, null],
  ]

  return (
    <div className="dev-toolbar">
      <button
        type="button"
        onClick={() => state.setScaleMode(state.scaleMode === 'educational' ? 'real' : 'educational')}
        onPointerUp={(event) => event.currentTarget.blur()}
      >
        스케일: {state.scaleMode === 'educational' ? '교육용' : '실제'}
      </button>
      {toggles.map(([label, on, toggle, key]) => (
        <button
          key={label}
          type="button"
          onClick={toggle}
          onPointerUp={(event) => event.currentTarget.blur()}
          title={key ? '단축키 ' + key : undefined}
        >
          {label}: {on ? '켬' : '끔'}
        </button>
      ))}
    </div>
  )
}
