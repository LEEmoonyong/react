import { useEffect, useRef } from 'react'
import { checkRow, chosenValue } from '../../lab/blueprint.js'
import { DESTINATIONS, ENGINES, LANDINGS, LAUNCH_SITES, MATERIALS, MISSION_TYPES, CRAFT_ENGINES, HEAT_SHIELDS, POWERS, SHIELDS, BOOSTERS } from '../../lab/parts.js'
import { dateText, durationText } from './labFormat.js'

// 추천 설계도: 고른 임무에 맞는 범위를 단계별로 보여 주고, 지금 설계가 그 안에 드는지 표시한다.

const STEP_NAMES = { goal: '1 목적지', launch: '2 발사', rocket: '3 로켓', craft: '4 탐사선' }
const TABLES = { site: LAUNCH_SITES, material: MATERIALS, craftEngine: CRAFT_ENGINES, landing: LANDINGS, heatShield: HEAT_SHIELDS, power: POWERS, shield: SHIELDS, booster: BOOSTERS }

function valueText(row, value) {
  if (row.id === 'launchDay') return dateText(value)
  if (row.id === 'tofDays') return durationText(value)
  if (row.kind === 'range') return `${Number(value.toPrecision(4)).toLocaleString('ko-KR')}${row.unit === '개' || row.unit === '%' ? '' : ' '}${row.unit}`
  if (row.id === 'redundancy') return value ? '두 벌씩' : '한 벌만'
  if (row.id.endsWith('.engine')) return ENGINES[value].name
  return TABLES[row.id]?.[value]?.name ?? String(value)
}

function adviceText(row) {
  if (row.kind === 'options') return row.all ? '무엇이든 좋습니다' : row.names.join(', ')
  const min = valueText(row, row.min)
  const max = valueText(row, row.max)
  if (min === max) return min
  if (row.id === 'launchDay') return `${min}부터 ${max}까지`
  if (row.atMin && row.atMax) return '얼마든 좋습니다'
  if (row.atMin) return `${max} 이하`
  if (row.atMax) return `${min} 이상`
  return `${min} 이상 ${max} 이하`
}

const MARKS = { good: ['✓', '알맞음'], off: ['!', '범위를 벗어남'], empty: ['·', '아직 고르지 않음'] }

export default function Blueprint({ design, blueprint, step, onFill }) {
  const list = useRef(null)
  // 지금 단계의 추천이 바로 보이게 한다
  useEffect(() => {
    const group = list.current?.querySelector(`[data-step="${step}"]`)
    if (group) list.current.scrollTop = group.offsetTop
  }, [step, blueprint])

  if (!design.destination || !design.mission) {
    return (
      <section className="lab-blueprint is-empty" aria-label="추천 설계도">
        <h3>추천 설계도</h3>
        <p>목적지와 임무를 고르면, 어떻게 만들어야 성공 확률이 높은지 여기에 나옵니다.</p>
      </section>
    )
  }
  const goal = `${DESTINATIONS[design.destination].name} ${MISSION_TYPES[design.mission].name}`
  if (blueprint === undefined) {
    return (
      <section className="lab-blueprint is-empty" aria-label="추천 설계도">
        <h3>추천 설계도 · {goal}</h3>
        <p>알맞은 범위를 계산하는 중…</p>
      </section>
    )
  }
  if (blueprint === null) {
    return (
      <section className="lab-blueprint is-empty" aria-label="추천 설계도">
        <h3>추천 설계도 · {goal}</h3>
        <p>이 탑재량으로는 성공할 만한 방법을 찾지 못했습니다. 탑재량을 줄이거나 다른 임무를 골라 보세요.</p>
      </section>
    )
  }
  return (
    <section className="lab-blueprint" aria-label="추천 설계도">
      <header>
        <div>
          <h3>추천 설계도 · {goal}</h3>
          <p>모두 이 범위로 맞추면 성공 확률이 높습니다 (최고 약 {Math.round(blueprint.probability * 100)}%).</p>
        </div>
        <button type="button" onClick={onFill}>이대로 채우기</button>
      </header>
      <div className="lab-blueprint-list" ref={list}>
        {Object.entries(STEP_NAMES).map(([id, name]) => (
          <div key={id} data-step={id} className={id === step ? 'is-current' : ''}>
            <h4>{name}</h4>
            <ul>
              {blueprint.rows.filter((row) => row.step === id).map((row) => {
                const state = checkRow(design, row)
                return (
                  <li key={row.id} className={`is-${state}`}>
                    <i title={MARKS[state][1]} aria-label={MARKS[state][1]}>{MARKS[state][0]}</i>
                    <span>{row.name}</span>
                    <b>
                      {adviceText(row)}
                      {state === 'off' && <small>지금 {valueText(row, chosenValue(design, row.id))}</small>}
                    </b>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
