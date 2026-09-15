import { simClock } from '../../sim/simClock.js'
import { useClock } from './useClock.js'

// 클릭 뒤 포커스를 지운다. 남아 있으면 Space(8단계의 상승 키)가 버튼을 다시 누른다.
const blur = (event) => event.currentTarget.blur()

export default function PlaybackButtons() {
  const { paused, live } = useClock()

  return (
    <div className="time-block time-playback">
      <button
        type="button"
        className={paused ? 'is-active' : ''}
        onClick={() => simClock.pause()}
        onPointerUp={blur}
        aria-label="일시정지"
        title="일시정지 (P)"
      >
        ❚❚
      </button>
      <button
        type="button"
        className={!paused ? 'is-active' : ''}
        onClick={() => simClock.play()}
        onPointerUp={blur}
        aria-label="재생"
        title="재생 (P)"
      >
        ▶
      </button>
      <button
        type="button"
        className={`time-now ${live ? 'is-dim' : ''}`}
        onClick={() => simClock.goNow()}
        onPointerUp={blur}
        title="날짜만 지금으로 (속도는 그대로)"
      >
        현재 시각
      </button>
    </div>
  )
}
