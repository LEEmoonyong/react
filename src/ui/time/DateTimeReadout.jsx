import { jdFromDate } from '../../astro/time.js'
import { useSimStore } from '../../store/useSimStore.js'
import { formatClock, formatOffset } from './formatDateTime.js'
import { formatRate } from './speedScale.js'
import { useClock } from './useClock.js'

export default function DateTimeReadout({ onOpenDialog }) {
  const { jdUT, rate, paused, live } = useClock()
  const timeZone = useSimStore((state) => state.timeZone)
  const clock = formatClock(jdUT, timeZone)

  const title = paused ? '일시정지' : live ? '현재 시각' : formatRate(rate)
  const offset = live ? null : formatOffset(jdUT - jdFromDate(new Date()))

  return (
    <div className="time-readout">
      <button
        type="button"
        className="time-date"
        onClick={onOpenDialog}
        title="날짜·시각 설정 (T)"
      >
        <span className="time-year">{clock.yearText}</span>
        <span className="time-rest">
          <span className="time-monthday">
            {clock.month}월 {clock.day}일
          </span>
          <span className="time-clock">
            {clock.timeText} <em>{clock.meridiem}</em> <small>{clock.zone}</small>
          </span>
        </span>
      </button>
      <div className="time-status">
        <strong>{title}</strong>
        {offset && <span>{offset}</span>}
      </div>
    </div>
  )
}
