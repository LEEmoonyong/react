import { simClock } from '../../sim/simClock.js'
import { MAX_INDEX, formatRate, indexToRate, rateToIndex } from './speedScale.js'
import { useClock } from './useClock.js'

const TICKS = Array.from({ length: 2 * MAX_INDEX + 1 }, (_, i) => i - MAX_INDEX)

export default function JogShuttle() {
  const { rate } = useClock()
  const index = rateToIndex(rate)

  return (
    <div className="time-block time-jog">
      <div className="time-jog-head">
        <span>◀ 과거로</span>
        <button type="button" onClick={() => simClock.setRate(0)} title="멈추기 (M)">
          멈추기
        </button>
        <span>미래로 ▶</span>
      </div>
      <input
        type="range"
        min={-MAX_INDEX}
        max={MAX_INDEX}
        step={1}
        value={index}
        list="jog-ticks"
        aria-label="시간 속도"
        aria-valuetext={formatRate(rate)}
        onChange={(event) => simClock.setRate(indexToRate(Number(event.target.value)))}
        onDoubleClick={() => simClock.setRate(0)}
      />
      <datalist id="jog-ticks">
        {TICKS.map((tick) => (
          <option key={tick} value={tick} />
        ))}
      </datalist>
      <div className="time-jog-value">{formatRate(rate)}</div>
    </div>
  )
}
