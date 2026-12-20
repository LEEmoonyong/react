import { utToTT } from '../../astro/time.js'
import { focusShip, rebuild, watchLaunch } from '../../lab/flight.js'
import { useLabStore } from '../../lab/labStore.js'
import { missionSummary, missionTimeline } from '../../lab/mission.js'
import { CRAFT_ENGINES, DESTINATIONS, ENGINES, MATERIALS } from '../../lab/parts.js'
import { craftPosition, toUT } from '../../lab/trajectory.js'
import { norm, sub } from '../../lab/vec.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { formatClock } from '../time/formatDateTime.js'
import { useClock } from '../time/useClock.js'
import { formatKoreanNumber } from './format.js'

// 실험실에서 만든 우주선의 정보: 임무, 지금 거리, 제원, 주요 시각.

export default function ShipInfoPanel({ id }) {
  const mission = useLabStore((state) => state.missions.find((m) => m.id === id))
  const followId = useSimStore((state) => state.followId)
  const timeZone = useSimStore((state) => state.timeZone)
  const { jdUT } = useClock()
  if (!mission) return null

  const { design, plan, outcome, revealed, stats } = mission
  const { clearSelection, setFollowId } = useSimStore.getState()
  const jdTT = utToTT(jdUT)
  const failed = !outcome.success && jdTT >= outcome.endJd
  const state = craftPosition(plan, failed ? outcome.endJd : jdTT)
  const following = followId === id
  const destination = DESTINATIONS[plan.destination]
  const date = (jd) => {
    const c = formatClock(toUT(jd), timeZone)
    return `${c.yearText}. ${c.month}. ${c.day}. ${c.timeText}`
  }
  const status = jdTT < plan.launchJd ? '발사 전' : failed ? `실패 · ${outcome.risk.title}` : jdTT >= plan.arriveJd ? '임무 성공' : '비행 중'
  return (
    <aside className="info-panel" aria-label={`${design.name} 정보`}>
      <header>
        <div>
          <h2>{design.name}</h2>
          <span className="info-kind">내가 만든 우주선</span>
        </div>
        <button type="button" className="info-close" onClick={clearSelection} aria-label="닫기" title="닫기 (Esc)">
          ✕
        </button>
      </header>
      <p className="info-description">{missionSummary(design)}</p>
      <div className="info-actions">
        <button type="button" onClick={() => focusShip(mission, { select: true })}>이 우주선으로 이동</button>
        <button type="button" className={following ? 'is-active' : ''} onClick={() => setFollowId(following ? null : id)}>
          {following ? '따라가는 중' : '따라가기'}
        </button>
      </div>
      <section>
        <h3>지금</h3>
        <dl>
          <dt>상태</dt>
          <dd>{status}</dd>
          <dt>지구까지</dt>
          <dd>{formatKoreanNumber(norm(sub(state.helio, state.earth)))} km</dd>
          <dt>{destination.name}까지</dt>
          <dd>{formatKoreanNumber(norm(sub(state.helio, state.target)))} km</dd>
        </dl>
      </section>
      <section>
        <h3>제원</h3>
        <dl>
          <dt>로켓</dt>
          <dd>
            높이 {stats.rocket.length.toFixed(0)} m · {Math.round(stats.rocket.liftoffMass / 1000).toLocaleString('ko-KR')}톤
          </dd>
          <dt>엔진</dt>
          <dd>{design.stages.map((stage, i) => `${i + 1}단 ${ENGINES[stage.engine].name}×${stage.count}`).join(', ')}</dd>
          <dt>소재</dt>
          <dd>{MATERIALS[design.material].name}</dd>
          <dt>탐사선</dt>
          <dd>
            {Math.round(stats.craftMass).toLocaleString('ko-KR')} kg · {CRAFT_ENGINES[design.craftEngine].name}
          </dd>
        </dl>
      </section>
      <section>
        <h3>주요 시각</h3>
        <ol className="mission-events">
          {missionTimeline(plan)
            .filter((event) => !(revealed && !outcome.success) || event.jd <= outcome.endJd)
            .map((event) => (
              <li key={event.id} className={jdTT >= event.jd ? 'is-past' : ''}>
                <button type="button" onClick={() => simClock.jumpTo(toUT(event.jd))} title="이 시각으로 이동">
                  <time>{date(event.jd)}</time>
                  <span>{event.label}</span>
                </button>
              </li>
            ))}
        </ol>
      </section>
      <div className="info-actions">
        <button type="button" onClick={() => watchLaunch(mission)}>발사 다시 보기</button>
        <button type="button" onClick={() => rebuild(mission)}>설계 불러오기</button>
      </div>
    </aside>
  )
}
