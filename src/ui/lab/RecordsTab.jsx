import { useState } from 'react'
import { SECONDS_PER_DAY } from '../../astro/constants.js'
import { rebuild, skipToResult, watchLaunch } from '../../lab/flight.js'
import { useLabStore } from '../../lab/labStore.js'
import { missionSummary } from '../../lab/mission.js'
import { toUT } from '../../lab/trajectory.js'
import { useSimStore } from '../../store/useSimStore.js'
import { formatDurationSeconds } from '../info/format.js'
import { formatClock } from '../time/formatDateTime.js'

// 발사 기록: 성공한 우주선은 격납고처럼 모아 보여 주고, 실패한 우주선은 원인과 고칠 점을 남긴다.

const FILTERS = [
  { id: 'all', name: '전체' },
  { id: 'success', name: '성공' },
  { id: 'failure', name: '실패' },
  { id: 'flying', name: '비행 중' },
]

const stateOf = (mission) => (!mission.revealed ? 'flying' : mission.outcome.success ? 'success' : 'failure')
const BADGES = { success: '✓ 성공', failure: '✕ 실패', flying: '➤ 비행 중' }

/** 설계의 색과 모양을 담은 작은 로켓 그림 */
function RocketIcon({ design }) {
  const { body, accent, flame, nose, fins } = design.style
  const tip = nose === 'cone' ? 'M14 26 L24 6 L34 26 Z' : nose === 'round' ? 'M14 26 A10 12 0 0 1 34 26 Z' : nose === 'blunt' ? 'M14 26 V18 Q14 12 24 12 Q34 12 34 18 V26 Z' : 'M14 26 Q15 13 24 5 Q33 13 34 26 Z'
  return (
    <svg className="record-icon" viewBox="0 0 48 92" aria-hidden="true">
      <path d="M17 74 Q24 96 31 74 Z" fill={flame} />
      {fins > 0 && <path d="M14 54 L4 74 L14 70 Z M34 54 L44 74 L34 70 Z" fill={accent} />}
      <rect x="14" y="26" width="20" height="48" fill={body} />
      <path d={tip} fill={accent} />
      <rect x="14" y={design.stages.length > 2 ? 36 : 44} width="20" height="3" fill={accent} />
      {design.stages.length > 2 && <rect x="14" y="52" width="20" height="3" fill={accent} />}
      {design.booster !== 'none' && <path d="M8 46 h5 v28 h-5 Z M35 46 h5 v28 h-5 Z" fill={body} stroke={accent} />}
    </svg>
  )
}

function Record({ mission }) {
  const timeZone = useSimStore((state) => state.timeZone)
  const [confirming, setConfirming] = useState(false)
  const { design, plan, outcome, probability, stats } = mission
  const state = stateOf(mission)
  const date = (jd) => {
    const c = formatClock(toUT(jd), timeZone)
    return `${c.yearText}. ${c.month}. ${c.day}.`
  }
  return (
    <li className={`record is-${state}`}>
      <RocketIcon design={design} />
      <div className="record-body">
        <header>
          <h3>{design.name}</h3>
          <span className="record-badge">{BADGES[state]}</span>
        </header>
        <p className="record-route">{missionSummary(design)}</p>
        <p className="record-facts">
          {date(plan.launchJd)} 발사 · {state === 'success' ? `${date(plan.arriveJd)} 도착` : state === 'flying' ? `${date(plan.arriveJd)} 도착 예정` : `발사 ${formatDurationSeconds((outcome.endJd - plan.launchJd) * SECONDS_PER_DAY)} 뒤 실패`} · 예상 성공 확률 {Math.round(probability * 100)}% · 이륙 무게{' '}
          {Math.round(stats.rocket.liftoffMass / 1000).toLocaleString('ko-KR')}톤
        </p>
        {state === 'failure' && (
          <div className="record-cause">
            <b>{outcome.risk.title}</b>
            <p>{outcome.risk.reason}</p>
            <p className="mission-advice">
              <b>다음에는</b> {outcome.risk.advice}
            </p>
          </div>
        )}
        <footer>
          {state === 'success' && <button type="button" className="is-active" onClick={() => skipToResult(mission)}>도착 장면 보기</button>}
          {state === 'failure' && (
            <button type="button" className="is-active" onClick={() => rebuild(mission, outcome.risk.fix)}>
              {outcome.risk.fix ? '고쳐서 다시 만들기' : '다시 도전'}
            </button>
          )}
          {state === 'flying' && <button type="button" className="is-active" onClick={() => watchLaunch(mission)}>발사부터 보기</button>}
          {state !== 'flying' && <button type="button" onClick={() => watchLaunch(mission)}>발사 다시 보기</button>}
          <button type="button" onClick={() => rebuild(mission)}>설계 불러오기</button>
          <button
            type="button"
            className="record-delete"
            onBlur={() => setConfirming(false)}
            onClick={() => {
              if (!confirming) return setConfirming(true)
              const sim = useSimStore.getState()
              if (sim.selectedId === mission.id || sim.followId === mission.id) sim.clearSelection()
              useLabStore.getState().removeMission(mission.id)
            }}
          >
            {confirming ? '정말 지우기' : '지우기'}
          </button>
        </footer>
      </div>
    </li>
  )
}

export default function RecordsTab() {
  const missions = useLabStore((state) => state.missions)
  const [filter, setFilter] = useState('all')
  if (!missions.length) {
    return (
      <div className="records-empty">
        <p>아직 발사한 우주선이 없습니다. 첫 우주선을 만들어 달로 보내 보세요.</p>
        <button type="button" onClick={() => useLabStore.getState().setTab('build')}>우주선 만들러 가기</button>
      </div>
    )
  }
  const count = (id) => (id === 'all' ? missions.length : missions.filter((m) => stateOf(m) === id).length)
  const shown = missions.filter((m) => filter === 'all' || stateOf(m) === filter)
  const finished = count('success') + count('failure')
  const causes = {}
  for (const m of missions) if (stateOf(m) === 'failure') causes[m.outcome.risk.title] = (causes[m.outcome.risk.title] ?? 0) + 1
  const [common] = Object.entries(causes).sort((a, b) => b[1] - a[1])
  return (
    <div className="records">
      <div className="records-top">
        <div className="lab-choices is-compact" role="group" aria-label="기록 거르기">
          {FILTERS.map((item) => (
            <button key={item.id} type="button" aria-pressed={filter === item.id} className={filter === item.id ? 'is-active' : ''} onClick={() => setFilter(item.id)}>
              <strong>{item.name} {count(item.id)}</strong>
            </button>
          ))}
        </div>
        {finished > 0 && (
          <p>
            지금까지 {finished}번 중 {count('success')}번 성공했습니다.
            {common && common[1] > 1 && ` 가장 잦은 실패 원인은 "${common[0]}"(${common[1]}번)입니다.`}
          </p>
        )}
      </div>
      {shown.length === 0 && <p className="records-none">여기에 해당하는 우주선이 없습니다.</p>}
      <ul className="record-list">
        {shown.map((mission) => (
          <Record key={mission.id} mission={mission} />
        ))}
      </ul>
    </div>
  )
}
