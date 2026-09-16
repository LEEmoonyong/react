import { BODIES, BODY_IDS } from '../data/bodies.js'
import { useSimStore } from '../store/useSimStore.js'
import { useViewShortcuts } from './useViewShortcuts.js'

const blur = (event) => event.currentTarget.blur()

// 확인용 임시 조작판. 10단계에서 제대로 된 UI로 바뀐다.
export default function DevToolbar() {
  const state = useSimStore()
  useViewShortcuts()

  const toggles = [
    ['궤도선', state.showOrbits, state.toggleOrbits, 'O'],
    ['별자리', state.showConstellations, state.toggleConstellations, 'K'],
    ['그리드', state.showGrid, state.toggleGrid, 'B'],
    ['기준선', state.showCelestialLines, state.toggleCelestialLines, null],
    ['자전축', state.showAxes, state.toggleAxes, null],
    ['빛 감쇠', state.realisticLight, state.toggleRealisticLight, null],
  ]

  return (
    <div className="dev-toolbar">
      <button
        type="button"
        onClick={() => state.setScaleMode(state.scaleMode === 'educational' ? 'real' : 'educational')}
        onPointerUp={blur}
      >
        스케일: {state.scaleMode === 'educational' ? '교육용' : '실제'}
      </button>
      {toggles.map(([label, on, toggle, key]) => (
        <button key={label} type="button" onClick={toggle} onPointerUp={blur} title={key ? '단축키 ' + key : undefined}>
          {label}: {on ? '켬' : '끔'}
        </button>
      ))}
      <select
        value={state.focusBodyId ?? ''}
        onChange={(event) => {
          state.setFocusBodyId(event.target.value || null)
          event.currentTarget.blur()
        }}
        aria-label="시점"
      >
        <option value="">시점: 전체</option>
        {BODY_IDS.map((id) => (
          <option key={id} value={id}>
            시점: {BODIES[id].name}
          </option>
        ))}
      </select>
    </div>
  )
}
