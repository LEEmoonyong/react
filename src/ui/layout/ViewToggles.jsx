import { useState } from 'react'
import { useSimStore } from '../../store/useSimStore.js'
import { blurOnPointerUp } from '../common/blurOnPointerUp.js'

const GROUND_TOGGLES = ['별자리', '천구 기준선', '은하 좌표']

// 표시 설정. 넓은 화면에서는 오른쪽 아래에 늘 보이고, 좁은 화면에서는 "보기" 버튼으로 연다.
export default function ViewToggles() {
  const state = useSimStore()
  const [open, setOpen] = useState(false)

  const inGround = state.cameraMode === 'ground'

  const allToggles = [
    ['궤도선', state.showOrbits, state.toggleOrbits, 'O'],
    ['이름', state.showLabels, state.toggleLabels, 'L'],
    ['별자리', state.showConstellations, state.toggleConstellations, 'K'],
    ['그리드', state.showGrid, state.toggleGrid, 'B'],
    ['천구 기준선', state.showCelestialLines, state.toggleCelestialLines, null],
    ['은하 좌표', state.showGalacticGrid, state.toggleGalacticGrid, null],
    ['자전축', state.showAxes, state.toggleAxes, null],
    ['빛 감쇠', state.realisticLight, state.toggleRealisticLight, null],
  ]

  // 지표면 관측에서는 하늘에 보이는 것만 남긴다
  const toggles = inGround ? allToggles.filter(([label]) => GROUND_TOGGLES.includes(label)) : allToggles

  // 색은 SmallBodyField의 점 색과 같다 (범례 역할)
  const smallBodies = [
    ['소행성대·트로이군', state.showAsteroidBelt, state.toggleAsteroidBelt, '#a8998a'],
    ['근지구 소행성', state.showNearEarth, state.toggleNearEarth, '#ff8a65'],
    ['카이퍼 벨트', state.showKuiperBelt, state.toggleKuiperBelt, '#7fb4e6'],
  ]

  const ground = [
    ['산·숲 풍경', state.showLandscape, state.toggleLandscape],
    ['고도·방위 격자', state.showHorizonGrid, state.toggleHorizonGrid],
    ['낮 하늘 (대기)', state.showAtmosphere, state.toggleAtmosphere],
  ]

  const outer = [
    ['탐사선 궤적', state.showSpacecraftPaths, state.toggleSpacecraftPaths],
    ['태양권 경계', state.showHeliosphere, state.toggleHeliosphere],
    ['근처 항성 (3D)', state.showNearbyStars, state.toggleNearbyStars],
    ['외계행성계', state.showExoplanets, state.toggleExoplanets],
    [state.scaleMode === 'real' ? '우리 은하 (3D)' : '우리 은하 (실제 크기에서)', state.showGalaxy, state.toggleGalaxy],
  ]

  return (
    <div className={`view-toggles ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="view-toggles-button bar-button"
        onClick={() => setOpen(!open)}
        onPointerUp={blurOnPointerUp}
        aria-expanded={open}
      >
        보기 설정 {open ? '▾' : '▴'}
      </button>
      <div className="view-toggles-list">
        {!inGround && (
          <div className="segmented" role="group" aria-label="스케일">
            <button
              type="button"
              className={state.scaleMode === 'educational' ? 'is-active' : ''}
              onClick={() => state.setScaleMode('educational')}
              onPointerUp={blurOnPointerUp}
              title="거리를 줄이고 천체를 키워 한눈에 보기"
            >
              교육용
            </button>
            <button
              type="button"
              className={state.scaleMode === 'real' ? 'is-active' : ''}
              onClick={() => state.setScaleMode('real')}
              onPointerUp={blurOnPointerUp}
              title="실제 크기와 거리 비율 (1 AU = 1)"
            >
              실제 크기
            </button>
          </div>
        )}
        {toggles.map(([label, on, toggle, key]) => (
          <button
            key={label}
            type="button"
            role="switch"
            aria-checked={on}
            className={`toggle ${on ? 'is-on' : ''}`}
            onClick={toggle}
            onPointerUp={blurOnPointerUp}
            title={key ? `단축키 ${key}` : undefined}
          >
            <span className="toggle-light" aria-hidden="true" />
            <span className="toggle-label">{label}</span>
            {key && <kbd>{key}</kbd>}
          </button>
        ))}
        {!inGround && (
          <>
            <span className="toggle-group-title">소천체</span>
            {smallBodies.map(([label, on, toggle, color]) => (
              <button
                key={label}
                type="button"
                role="switch"
                aria-checked={on}
                className={`toggle ${on ? 'is-on' : ''}`}
                onClick={toggle}
                onPointerUp={blurOnPointerUp}
              >
                <span className="toggle-light" style={on ? { background: color, boxShadow: `0 0 6px ${color}` } : undefined} />
                <span className="toggle-label">{label}</span>
              </button>
            ))}
          </>
        )}
        {inGround && (
          <>
            <span className="toggle-group-title">지표면 관측</span>
            {ground.map(([label, on, toggle]) => (
              <button
                key={label}
                type="button"
                role="switch"
                aria-checked={on}
                className={`toggle ${on ? 'is-on' : ''}`}
                onClick={toggle}
                onPointerUp={blurOnPointerUp}
              >
                <span className="toggle-light" aria-hidden="true" />
                <span className="toggle-label">{label}</span>
              </button>
            ))}
          </>
        )}
        {!inGround && (
          <>
            <span className="toggle-group-title">태양계 밖</span>
            {outer.map(([label, on, toggle]) => (
              <button
                key={label}
                type="button"
                role="switch"
                aria-checked={on}
                className={`toggle ${on ? 'is-on' : ''}`}
                onClick={toggle}
                onPointerUp={blurOnPointerUp}
              >
                <span className="toggle-light" aria-hidden="true" />
                <span className="toggle-label">{label}</span>
              </button>
            ))}
          </>
        )}
        {state.cameraMode === 'fly' && (
          <button
            type="button"
            role="switch"
            aria-checked={state.showTouchControls}
            className={`toggle ${state.showTouchControls ? 'is-on' : ''}`}
            onClick={state.toggleTouchControls}
            onPointerUp={blurOnPointerUp}
            title="가상 조이스틱과 버튼 (터치 화면)"
          >
            <span className="toggle-light" aria-hidden="true" />
            <span className="toggle-label">터치 조작판</span>
          </button>
        )}
        {state.cameraMode === 'fly' && (
          <button
            type="button"
            role="switch"
            aria-checked={state.horizonLock}
            className={`toggle ${state.horizonLock ? 'is-on' : ''}`}
            onClick={state.toggleHorizonLock}
            onPointerUp={blurOnPointerUp}
            title="끄면 Q/E로 화면을 기울일 수 있는 6DOF 시점"
          >
            <span className="toggle-light" aria-hidden="true" />
            <span className="toggle-label">수평 고정</span>
          </button>
        )}
      </div>
    </div>
  )
}
