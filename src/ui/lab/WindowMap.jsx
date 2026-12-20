import { useEffect, useRef, useState } from 'react'
import { launchOpportunities } from '../../lab/launchWindows.js'
import { dateText, durationText } from './labFormat.js'

// 발사 기회 지도(포크찹 그래프): 가로는 발사일, 세로는 비행 기간, 밝을수록 속도 변화가 적어 쉽다.
// 우주 기관이 발사 날짜를 정할 때 쓰는 그래프와 같은 계산이다.

// 한 가지 색의 밝기만 바꾼다 (어두움 = 연료가 많이 듦, 밝음 = 적게 듦)
const RAMP = ['#0d1b2e', '#12345c', '#1b5291', '#2f7bd0', '#6aaef2', '#c4e1ff']

const hex = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
function rampColor(t) {
  const x = Math.min(Math.max(t, 0), 1) * (RAMP.length - 1)
  const i = Math.min(Math.floor(x), RAMP.length - 2)
  const a = hex(RAMP[i])
  const b = hex(RAMP[i + 1])
  return a.map((v, k) => Math.round(v + (b[k] - v) * (x - i)))
}

const cache = new Map()

export default function WindowMap({ destination, mission, startDay, launchDay, tofDays, onPick }) {
  const canvas = useRef(null)
  const [hover, setHover] = useState(null)
  const key = `${destination}|${mission}|${startDay}`
  const [map, setMap] = useState(() => cache.get(key) ?? null)

  // 계산에 0.1초쯤 걸리므로 화면을 먼저 그린 뒤 계산한다
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!cache.has(key)) cache.set(key, launchOpportunities(destination, mission, startDay))
      setMap({ ...cache.get(key), key })
    }, 0)
    return () => clearTimeout(timer)
  }, [key, destination, mission, startDay])

  const ready = map?.key === key ? map : null

  useEffect(() => {
    if (!ready || !canvas.current) return
    const { days, tofs, cost, best } = ready
    const g = canvas.current.getContext('2d')
    const image = g.createImageData(days.length, tofs.length)
    for (let row = 0; row < tofs.length; row++) {
      for (let column = 0; column < days.length; column++) {
        const c = cost[row][column]
        // 가장 쉬운 값의 1.9배에서 가장 어두워진다
        const color = rampColor(c === null || !best ? 0 : 1 - (c / best.cost - 1) / 0.9)
        const i = ((tofs.length - 1 - row) * days.length + column) * 4
        image.data.set([...color, 255], i)
      }
    }
    g.putImageData(image, 0, 0)
  }, [ready])

  if (!ready?.best) return <div className="window-map is-loading">{ready ? '이 기간에는 갈 수 있는 길이 없습니다.' : '발사 기회를 계산하는 중…'}</div>

  const { days, tofs, cost, options } = ready
  const left = days[0]
  const right = days.at(-1)
  const x = ((launchDay - left) / (right - left)) * 100
  const y = 100 - ((tofDays - tofs[0]) / (tofs.at(-1) - tofs[0])) * 100
  const cellAt = (event) => {
    const box = event.currentTarget.getBoundingClientRect()
    const column = Math.min(Math.max(Math.floor(((event.clientX - box.left) / box.width) * days.length), 0), days.length - 1)
    const row = tofs.length - 1 - Math.min(Math.max(Math.floor(((event.clientY - box.top) / box.height) * tofs.length), 0), tofs.length - 1)
    return { day: days[column], tof: tofs[row], cost: cost[row][column], left: event.clientX - box.left, top: event.clientY - box.top, flip: event.clientX - box.left > box.width * 0.6 }
  }

  return (
    <div className="window-map">
      <div className="window-options" role="group" aria-label="추천 발사 기회">
        {options.map((option) => (
          <button
            key={option.day}
            type="button"
            className={option.day === launchDay && option.tof === tofDays ? 'is-active' : ''}
            onClick={() => onPick(option.day, option.tof)}
          >
            <strong>{dateText(option.day)} 발사</strong>
            <span>
              {durationText(option.tof)} 비행 · 속도 변화 {option.cost.toFixed(1)} km/s{option === ready.best || option.day === ready.best.day ? ' · 가장 쉬움' : ''}
            </span>
          </button>
        ))}
      </div>
      <div className="window-plot">
        <span className="window-axis-y">비행 기간</span>
        <div
          className="window-canvas"
          onPointerMove={(event) => setHover(cellAt(event))}
          onPointerLeave={() => setHover(null)}
          onClick={(event) => {
            const cell = cellAt(event)
            if (cell.cost !== null) onPick(cell.day, cell.tof)
          }}
        >
          <canvas ref={canvas} width={days.length} height={tofs.length} role="img" aria-label="발사일과 비행 기간별로 필요한 속도 변화. 추천 기회는 위 버튼으로 고를 수 있습니다." />
          <span className="window-tick is-top">{durationText(tofs.at(-1))}</span>
          <span className="window-tick is-bottom">{durationText(tofs[0])}</span>
          {x >= 0 && x <= 100 && y >= 0 && y <= 100 && <i className="window-marker" style={{ left: `${x}%`, top: `${y}%` }} />}
          {hover && (
            <div className={`window-tip ${hover.flip ? 'is-flipped' : ''}`} style={{ left: hover.left, top: hover.top }}>
              <b>{hover.cost === null ? '갈 수 없음' : `${hover.cost.toFixed(1)} km/s`}</b>
              <span>{dateText(hover.day)} 발사</span>
              <span>{durationText(hover.tof)} 비행</span>
            </div>
          )}
        </div>
        <div className="window-axis-x">
          <span>{dateText(left)}</span>
          <span>발사일</span>
          <span>{dateText(right)}</span>
        </div>
      </div>
      <div className="window-legend">
        <p>
          <span>연료 많이 듦</span>
          <i style={{ background: `linear-gradient(90deg, ${RAMP.join(',')})` }} />
          <span>적게 듦 (쉬움)</span>
          <span><u />지금 고른 때</span>
        </p>
        <p>오른쪽일수록 늦게 출발하고, 위쪽일수록 오래 날아갑니다. <b>하얀 곳을 누르면</b> 작은 로켓으로도 갈 수 있는 날이 골라집니다.</p>
      </div>
    </div>
  )
}
