import { AU_KM, C_KM_S } from '../astro/constants.js'
import { useFlightState } from '../camera/flightState.js'
import { bodyName } from './bodyName.js'
import { useSimStore } from '../store/useSimStore.js'
import { formatKoreanNumber, formatLongDistance } from './info/format.js'

// 자유 비행 정보: 기준 천체, 가장 가까운 천체, 속도, 조준점, 조작 안내.
export default function FlightHud() {
  const cameraMode = useSimStore((state) => state.cameraMode)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const speedLevel = useSimStore((state) => state.speedLevel)
  const horizonLock = useSimStore((state) => state.horizonLock)
  const touch = useSimStore((state) => state.showTouchControls)
  const flight = useFlightState()

  if (cameraMode !== 'fly') return null

  const isReal = scaleMode === 'real'
  const name = bodyName

  // 실제 스케일에서만 물리 속도가 의미 있다 (교육용 스케일은 거리가 압축되어 있음)
  let speedText = `속도 단계 ×${speedLevel.toPrecision(3)}`
  let lightNote = null
  if (isReal) {
    const kmPerSecond = flight.speed * AU_KM
    const lightRatio = kmPerSecond / C_KM_S
    speedText = lightRatio < 1e-6 ? `${formatKoreanNumber(kmPerSecond)} km/s` : `${formatKoreanNumber(kmPerSecond)} km/s · 빛의 ${lightRatio < 0.01 ? lightRatio.toExponential(1) : lightRatio < 100 ? lightRatio.toFixed(2) : formatKoreanNumber(lightRatio)}배`
    if (lightRatio > 1) lightNote = '빛보다 빠른 속도 — 현실에서는 불가능합니다'
  }

  return (
    <>
      {(flight.pointerLocked || touch) && <div className="crosshair" aria-hidden="true" />}
      <div id="flight-target" className="flight-target" hidden aria-hidden="true">
        <span className="flight-target-arrow" />
        <span className="flight-target-label" />
      </div>
      <div className="flight-hud">
        <strong>자유 비행</strong>
        <span>기준: {name(flight.referenceId) ?? '태양계'}</span>
        {flight.nearestId && (
          <span>
            가까운 천체: {name(flight.nearestId)}
            {isReal && ` ${formatLongDistance(flight.surfaceDistance)}`}
          </span>
        )}
        <span>{speedText}</span>
        <span>{flight.aiming ? '조준 중' : horizonLock ? '수평 고정' : '6DOF'}</span>
      </div>
      {lightNote && <div className="flight-note">{lightNote}</div>}
      {touch ? (
        <div className="flight-help">
          조이스틱: 이동 · 화면 끌기: 시점 · 짧게 누르기: 천체 고르기 · 조준: 고른 천체 쪽으로 · ▲▼: 상승/하강 · +−: 속도
        </div>
      ) : (
        !flight.pointerLocked && (
          <div className="flight-help">
            화면 클릭: 마우스로 시점 (Esc로 해제) · 우클릭 드래그: 시점 · WASD/방향키: 이동 · Space/Shift(C): 상승/하강 ·
            X: 부스트 · 휠: 속도 · {horizonLock ? '' : 'Q/E: 롤 · '}V: 궤도 모드
          </div>
        )
      )}
    </>
  )
}
