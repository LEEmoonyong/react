// 실험실에서 쓰는 작은 입력 부품

export function Choices({ label, options, value, onChange, compact = false }) {
  return (
    <fieldset className="lab-field">
      <legend>{label}</legend>
      <div className={`lab-choices ${compact ? 'is-compact' : ''}`}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={option.id === value}
            className={option.id === value ? 'is-active' : ''}
            disabled={option.disabled}
            onClick={() => onChange(option.id)}
          >
            <strong>{option.name}</strong>
            {option.meta && <em>{option.meta}</em>}
            {!compact && option.note && <span>{option.note}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** log가 참이면 작은 값도 섬세하게 고를 수 있게 로그로 나눈다 */
export function Slider({ label, value, min, max, step = 1, log = false, unit = '', format, hint, onChange }) {
  const empty = value === null // 아직 고르지 않음
  const position = empty ? (log ? 0 : min) : log ? (Math.log(value / min) / Math.log(max / min)) * 1000 : value
  const change = (raw) => {
    if (!log) return onChange(raw)
    const next = min * (max / min) ** (raw / 1000)
    onChange(Number(next.toPrecision(3)))
  }
  return (
    <label className={`lab-slider ${empty ? 'is-unset' : ''}`}>
      <span>
        {label}
        <b>
          {empty ? '정하지 않음' : `${format ? format(value) : value.toLocaleString('ko-KR')}${unit && ` ${unit}`}`}
        </b>
      </span>
      <input
        type="range"
        min={log ? 0 : min}
        max={log ? 1000 : max}
        step={log ? 1 : step}
        value={position}
        aria-valuetext={empty ? '정하지 않음' : `${format ? format(value) : value} ${unit}`}
        onPointerUp={(event) => empty && change(Number(event.target.value))} // 맨 왼쪽을 누르면 값이 바뀌지 않아 onChange가 오지 않는다
        onChange={(event) => change(Number(event.target.value))}
      />
      {hint && <small>{hint}</small>}
    </label>
  )
}

export function Stepper({ label, value, min, max, onChange }) {
  return (
    <div className="lab-stepper" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`${label} 줄이기`}>
        −
      </button>
      <b>{value}</b>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label} 늘리기`}>
        +
      </button>
    </div>
  )
}
