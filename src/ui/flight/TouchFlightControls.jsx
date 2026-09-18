import { useEffect, useRef, useState } from 'react'
import { Quaternion } from 'three'
import { deviceQuaternion, joystickVector, orientationDelta, resetTouchFlight, touchFlight } from '../../input/touchFlight.js'
import { useSimStore } from '../../store/useSimStore.js'

// 터치 기기 자유 비행 조작판: 왼쪽 가상 조이스틱(앞뒤·좌우), 오른쪽 버튼(상승·하강·부스트·속도·조준·자이로).
// 시점은 화면을 끌어 돌리고(FreeFlyControls), 자이로를 켜면 기기를 움직이는 대로 돈다.

const STICK_RADIUS = 50

/** 손가락이 요소 밖으로 나가도 계속 받도록 포인터를 붙잡는다 (이미 끝난 포인터면 무시) */
function capture(event) {
  try {
    event.currentTarget.setPointerCapture(event.pointerId)
  } catch {
    // 합성 이벤트나 이미 뗀 포인터
  }
}

function Joystick() {
  const base = useRef(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const pointer = useRef(null)

  const update = (event) => {
    const rect = base.current.getBoundingClientRect()
    const v = joystickVector(event.clientX - (rect.left + rect.width / 2), event.clientY - (rect.top + rect.height / 2), STICK_RADIUS)
    touchFlight.stick.x = v.x
    touchFlight.stick.z = v.z
    setKnob({ x: v.knobX, y: v.knobY })
  }
  const release = (event) => {
    if (event.pointerId !== pointer.current) return
    pointer.current = null
    touchFlight.stick.x = 0
    touchFlight.stick.z = 0
    setKnob({ x: 0, y: 0 })
  }

  return (
    <div
      ref={base}
      className="joystick"
      role="application"
      aria-label="이동 조이스틱: 위로 밀면 앞으로, 옆으로 밀면 옆으로"
      onPointerDown={(event) => {
        pointer.current = event.pointerId
        capture(event)
        update(event)
      }}
      onPointerMove={(event) => {
        if (event.pointerId === pointer.current) update(event)
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <span className="joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  )
}

/** 누르고 있는 동안만 켜지는 버튼 */
function HoldButton({ label, title, onChange, className = '' }) {
  const [held, setHeld] = useState(false)
  const set = (value) => (event) => {
    if (value) capture(event)
    setHeld(value)
    onChange(value)
  }
  return (
    <button
      type="button"
      className={`touch-button ${className} ${held ? 'is-held' : ''}`}
      aria-label={title}
      title={title}
      onPointerDown={set(true)}
      onPointerUp={set(false)}
      onPointerCancel={set(false)}
      onContextMenu={(event) => event.preventDefault()}
    >
      {label}
    </button>
  )
}

const screenAngle = () => (typeof screen !== 'undefined' && screen.orientation ? screen.orientation.angle : (window.orientation ?? 0))

/** 자이로: 기기 방향이 바뀐 만큼 시점을 돌린다 (처음 켤 때의 자세가 기준) */
function useGyroLook(enabled) {
  useEffect(() => {
    if (!enabled) return
    let previous = null
    const current = new Quaternion()
    const onOrientation = (event) => {
      if (event.alpha === null || event.beta === null || event.gamma === null) return
      deviceQuaternion(event.alpha, event.beta, event.gamma, screenAngle(), current)
      if (previous) {
        const delta = orientationDelta(previous, current)
        touchFlight.yaw += delta.yaw
        touchFlight.pitch += delta.pitch
      } else {
        previous = new Quaternion()
      }
      previous.copy(current)
    }
    window.addEventListener('deviceorientation', onOrientation)
    return () => window.removeEventListener('deviceorientation', onOrientation)
  }, [enabled])
}

export default function TouchFlightControls() {
  const selectedId = useSimStore((state) => state.selectedId)
  const speedLevel = useSimStore((state) => state.speedLevel)
  const { stepSpeedLevel, setCameraMode } = useSimStore.getState()
  const [gyro, setGyro] = useState(false)
  const [gyroError, setGyroError] = useState(null)
  const gyroSupported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window
  useGyroLook(gyro)

  useEffect(() => () => resetTouchFlight(), [])

  const toggleGyro = async () => {
    if (gyro) {
      setGyro(false)
      return
    }
    try {
      // iOS Safari는 사용자가 누른 순간에 권한을 물어야 한다
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        const answer = await DeviceOrientationEvent.requestPermission()
        if (answer !== 'granted') throw new Error('denied')
      }
      setGyroError(null)
      setGyro(true)
    } catch {
      setGyroError('기기 방향 센서를 쓸 수 없습니다')
    }
  }

  return (
    <div className="touch-flight">
      <Joystick />
      <div className="touch-buttons">
        <HoldButton label="▲" title="상승 (누르고 있기)" onChange={(on) => (touchFlight.vertical = on ? 1 : 0)} />
        <HoldButton label="▼" title="하강 (누르고 있기)" onChange={(on) => (touchFlight.vertical = on ? -1 : 0)} />
        <HoldButton label="부스트" title="10배 빠르게 (누르고 있기)" className="small-text" onChange={(on) => (touchFlight.boost = on)} />
        <button type="button" className="touch-button" title="느리게" aria-label="느리게" onClick={() => stepSpeedLevel(-2)}>
          −
        </button>
        <span className="touch-speed" aria-live="polite" title="속도 단계">
          ×{speedLevel.toPrecision(2)}
        </span>
        <button type="button" className="touch-button" title="빠르게" aria-label="빠르게" onClick={() => stepSpeedLevel(2)}>
          +
        </button>
        <button
          type="button"
          className="touch-button small-text"
          disabled={!selectedId}
          title={selectedId ? '고른 천체 쪽으로 방향 돌리기' : '먼저 천체를 고르세요 (화면을 짧게 누르거나 검색)'}
          onClick={() => (touchFlight.aimRequested = true)}
        >
          조준
        </button>
        {gyroSupported ? (
          <button type="button" className={`touch-button small-text ${gyro ? 'is-held' : ''}`} aria-pressed={gyro} onClick={toggleGyro}>
            자이로
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="touch-button small-text" onClick={() => setCameraMode('orbit')} title="궤도 모드로 돌아가기">
          궤도로
        </button>
      </div>
      {gyroError && <div className="touch-flight-error">{gyroError}</div>}
    </div>
  )
}
