import { simClock } from '../../sim/simClock.js'
import { useClock } from './useClock.js'

// 어느 시점에 있든 즉시 지금으로 돌아와 실제 시계에 맞춰 흐르게 한다.
export default function RealtimeLockButton() {
  const { live } = useClock()

  return (
    <button
      type="button"
      className={`time-block time-lock ${live ? 'is-active' : ''}`}
      onClick={() => simClock.lockRealtime()}
      onPointerUp={(event) => event.currentTarget.blur()}
      title="지금으로 즉시 복귀하고 실시간으로 고정 (N)"
    >
      태양시 고정하기
    </button>
  )
}
