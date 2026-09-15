import { useEffect, useState } from 'react'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { formatClock, zonedInputToJd } from './formatDateTime.js'
import { addCalendar, seasonJds, todayNoonJd } from './timeJumps.js'

const TIME_ZONES = ['Asia/Seoul', 'UTC', 'Asia/Tokyo', 'Europe/London', 'America/New_York', 'America/Los_Angeles']
const MIN_YEAR = -2999
const MAX_YEAR = 3000

const FIELDS = [
  { key: 'year', label: '연', min: MIN_YEAR, max: MAX_YEAR, width: 5 },
  { key: 'month', label: '월', min: 1, max: 12, width: 3 },
  { key: 'day', label: '일', min: 1, max: 31, width: 3 },
  { key: 'hour', label: '시', min: 0, max: 23, width: 3 },
  { key: 'minute', label: '분', min: 0, max: 59, width: 3 },
]

const JUMPS = [
  { label: '−1년', delta: { years: -1 } },
  { label: '−1개월', delta: { months: -1 } },
  { label: '−1일', delta: { days: -1 } },
  { label: '−1시간', delta: { hours: -1 } },
  { label: '+1시간', delta: { hours: 1 } },
  { label: '+1일', delta: { days: 1 } },
  { label: '+1개월', delta: { months: 1 } },
  { label: '+1년', delta: { years: 1 } },
]

export default function DateTimeDialog({ open, onClose }) {
  const timeZone = useSimStore((state) => state.timeZone)
  const setTimeZone = useSimStore((state) => state.setTimeZone)
  const [form, setForm] = useState(null)

  const loadFromClock = () => {
    const c = formatClock(simClock.jdUT, timeZone)
    setForm({ year: c.year, month: c.month, day: c.day, hour: c.hour, minute: c.minute })
  }

  useEffect(() => {
    if (open) loadFromClock()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, timeZone])

  if (!open || !form) return null

  const apply = () => {
    simClock.jumpTo(zonedInputToJd(form, timeZone))
    onClose()
  }

  const jump = (delta) => {
    simClock.jumpTo(addCalendar(simClock.jdUT, delta))
    loadFromClock()
  }

  const jumpToJd = (jd) => {
    simClock.jumpTo(jd)
    loadFromClock()
  }

  const outOfEngineRange = form.year < 1000 || form.year > 3000
  const seasons = seasonJds(Math.min(Math.max(form.year, 1700), 2300))

  return (
    <div className="time-dialog-backdrop" onPointerDown={onClose}>
      <div
        className="time-dialog"
        role="dialog"
        aria-label="날짜·시각 설정"
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose()
          if (event.key === 'Enter') apply()
        }}
      >
        <h2>날짜·시각 설정</h2>

        <div className="time-dialog-fields">
          {FIELDS.map(({ key, label, min, max, width }) => (
            <label key={key}>
              <input
                type="number"
                value={form[key]}
                min={min}
                max={max}
                size={width}
                onChange={(event) => setForm({ ...form, [key]: Number(event.target.value) })}
              />
              {label}
            </label>
          ))}
          <label className="time-dialog-zone">
            <select value={timeZone} onChange={(event) => setTimeZone(event.target.value)}>
              {[...new Set([timeZone, ...TIME_ZONES])].map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
            시간대
          </label>
        </div>

        <div className="time-dialog-jumps">
          {JUMPS.map(({ label, delta }) => (
            <button key={label} type="button" onClick={() => jump(delta)}>
              {label}
            </button>
          ))}
        </div>

        <div className="time-dialog-jumps">
          <button type="button" onClick={() => jumpToJd(todayNoonJd())}>
            오늘 정오
          </button>
          {seasons.map(({ label, jd }) => (
            <button key={label} type="button" onClick={() => jumpToJd(jd)}>
              {label}
            </button>
          ))}
        </div>

        {outOfEngineRange && (
          <p className="time-dialog-note">
            서기 1000년 이전과 3000년 이후는 근사 계산이라 행성 위치 오차가 커집니다.
          </p>
        )}
        {form.year === 1582 && form.month === 10 && form.day > 4 && form.day < 15 && (
          <p className="time-dialog-note">
            1582년 10월 5일~14일은 달력 개정으로 존재하지 않는 날짜입니다.
          </p>
        )}

        <div className="time-dialog-actions">
          <button type="button" onClick={onClose}>
            취소
          </button>
          <button type="button" className="is-primary" onClick={apply}>
            적용
          </button>
        </div>
      </div>
    </div>
  )
}
