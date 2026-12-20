import { SECONDS_PER_DAY } from '../../astro/constants.js'
import { utToTT } from '../../astro/time.js'
import { focusShip, rebuild, showWholePath, skipToResult } from '../../lab/flight.js'
import { useLabStore } from '../../lab/labStore.js'
import { missionTimeline } from '../../lab/mission.js'
import { DESTINATIONS, EARTH, MISSION_TYPES } from '../../lab/parts.js'
import { flightEvent } from '../../lab/stagecraft.js'
import { missionPosition } from '../../lab/shipScene.js'
import { ASCENT_SECONDS, toUT } from '../../lab/trajectory.js'
import { norm, sub } from '../../lab/vec.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { formatDurationSeconds, formatKoreanNumber } from '../info/format.js'
import { formatClock } from '../time/formatDateTime.js'
import { useClock } from '../time/useClock.js'

// 발사한 우주선의 비행 안내판: 단계, 고도·속도, 남은 거리, 그리고 결과.

const PHASES = {
  ready: '발사 준비',
  ascent: '상승 중',
  parking: '대기 궤도',
  cruise: '목적지로 비행 중',
  orbit: '궤도를 도는 중',
  landed: '표면에 있음',
  departed: '관측을 마치고 계속 비행 중',
}

/** 지금 속도와 거리. 지구 가까이에서는 지구 기준, 목적지 가까이에서는 목적지 기준, 그 사이는 태양 기준 */
function telemetry(mission, jdTT) {
  const { plan } = mission
  const now = missionPosition(mission, jdTT)
  const step = 1 / SECONDS_PER_DAY
  const next = missionPosition(mission, jdTT + step * 2)
  const altitude = norm(sub(now.helio, now.earth)) - EARTH.radius
  const remaining = norm(sub(now.helio, now.target)) - DESTINATIONS[plan.destination].radius
  const reference = remaining < 1e6 && remaining < altitude * 0.2 ? 'target' : altitude < 1e6 ? 'earth' : 'sun'
  const relative = (state) => (reference === 'sun' ? state.helio : sub(state.helio, state[reference]))
  return { phase: now.phase, altitude, remaining, reference, speed: norm(sub(relative(next), relative(now))) / 2 }
}

const REFERENCE = { earth: '지구 기준', sun: '태양 기준' }
const distance = (km) => `${formatKoreanNumber(Math.max(km, 0))} km`

export default function MissionHud() {
  const activeId = useLabStore((state) => state.activeId)
  const mission = useLabStore((state) => state.missions.find((m) => m.id === state.activeId))
  const autoPace = useLabStore((state) => state.autoPace)
  const dialog = useSimStore((state) => state.dialog)
  const { jdUT } = useClock()
  if (!activeId || !mission || dialog === 'lab') return null

  const { setActive, setAutoPace, setTab } = useLabStore.getState()
  const { plan, design, outcome } = mission
  const jdTT = utToTT(jdUT)
  const since = (jdTT - plan.launchJd) * SECONDS_PER_DAY
  const finished = jdTT >= outcome.endJd

  if (finished) return <ResultCard mission={mission} onClose={() => setActive(null)} onRecords={() => {
    setTab('records')
    setActive(null)
    useSimStore.getState().openDialog('lab')
  }} />

  const t = telemetry(mission, jdTT)
  const steps = missionTimeline(plan)
  const current = steps.filter((step) => jdTT >= step.jd).length - 1
  const leg = current < 0 ? 0 : current >= steps.length - 1 ? 1 : (jdTT - steps[current].jd) / (steps[current + 1].jd - steps[current].jd)
  const nearTarget = t.remaining < t.altitude
  const countdown = since < 0 && since > -10 ? Math.ceil(-since) : null

  return (
    <>
      {countdown !== null && countdown <= 5 && <div className="launch-countdown" key={countdown} aria-live="assertive">{countdown}</div>}
      {since >= 0 && since < 4 && <div className="launch-countdown is-go">발사!</div>}
      <section className="mission-hud" aria-label={`${design.name} 비행 안내`}>
        <header>
          <i className="mission-dot" style={{ background: design.style.trail }} />
          <strong>{design.name}</strong>
          <span>{flightEvent(mission, jdTT) ?? PHASES[t.phase]}</span>
          <button type="button" className="mission-close" onClick={() => {
            useLabStore.setState({ leavingId: mission.id }) // 다시 보던 임무도 끝까지 날게 둔다
            setActive(null)
          }} aria-label="안내판 닫기" title="안내판 닫기 (우주선은 계속 날아갑니다)">
            ✕
          </button>
        </header>
        <ol className="mission-steps">
          {steps.map((step, i) => (
            <li key={step.id} className={i <= current ? 'is-done' : ''}>
              <span className="mission-step-bar">
                <i style={{ width: `${i < current ? 100 : i === current ? Math.min(leg * 100, 100) : 0}%` }} />
              </span>
              {step.label}
            </li>
          ))}
        </ol>
        <dl>
          <div>
            <dt>{since < 0 ? '발사까지' : '발사 뒤'}</dt>
            <dd>{formatDurationSeconds(Math.abs(since))}</dd>
          </div>
          <div>
            <dt>{nearTarget ? `${DESTINATIONS[plan.destination].name}까지` : since < ASCENT_SECONDS * 3 ? '고도' : '지구에서'}</dt>
            <dd>{distance(nearTarget ? t.remaining : t.altitude)}</dd>
          </div>
          <div>
            <dt>속도 ({REFERENCE[t.reference] ?? `${DESTINATIONS[plan.destination].name} 기준`})</dt>
            <dd>{since < 0 ? '0' : t.speed.toFixed(2)} km/s</dd>
          </div>
        </dl>
        <footer>
          <button type="button" className={autoPace ? 'is-active' : ''} aria-pressed={autoPace} onClick={() => {
            if (!autoPace) simClock.play()
            setAutoPace(!autoPace)
          }}>
            {autoPace ? '시간 자동 조절 중' : '시간 자동 조절'}
          </button>
          <button type="button" onClick={() => focusShip(mission)}>우주선 보기</button>
          <button type="button" onClick={() => showWholePath(mission)}>전체 경로 보기</button>
          <button type="button" onClick={() => skipToResult(mission)}>결과로 건너뛰기</button>
        </footer>
      </section>
    </>
  )
}

function ResultCard({ mission, onClose, onRecords }) {
  const timeZone = useSimStore((state) => state.timeZone)
  const { design, plan, outcome, probability } = mission
  const destination = DESTINATIONS[plan.destination]
  const clock = formatClock(toUT(outcome.success ? plan.arriveJd : outcome.endJd), timeZone)
  const when = `${clock.yearText}. ${clock.month}. ${clock.day}.`
  const elapsed = formatDurationSeconds((outcome.endJd - plan.launchJd) * SECONDS_PER_DAY)
  if (outcome.success) {
    return (
      <section className="mission-hud mission-result is-success" role="status">
        <header>
          <span className="mission-badge">✓ 임무 성공</span>
          <button type="button" className="mission-close" onClick={onClose} aria-label="닫기">✕</button>
        </header>
        <h2>{design.name}</h2>
        <p>
          {when}, {elapsed} 만에 {destination.name} {MISSION_TYPES[plan.mission].verb}했습니다. 성공 확률 {Math.round(probability * 100)}%의 임무였습니다.
        </p>
        <footer>
          <button type="button" className="is-active" onClick={() => skipToResult(mission)}>도착 장면 다시 보기</button>
          <button type="button" onClick={onRecords}>실험실 기록 보기</button>
        </footer>
      </section>
    )
  }
  const { risk } = outcome
  return (
    <section className="mission-hud mission-result is-failure" role="status">
      <header>
        <span className="mission-badge">✕ 임무 실패</span>
        <button type="button" className="mission-close" onClick={onClose} aria-label="닫기">✕</button>
      </header>
      <h2>{risk.title}</h2>
      <p>
        {design.name} · 발사 {elapsed} 뒤. {risk.reason}
      </p>
      <p className="mission-advice">
        <b>다음에는</b> {risk.advice}
      </p>
      <footer>
        <button type="button" className="is-active" onClick={() => rebuild(mission, risk.fix)}>
          {risk.fix ? '고쳐서 다시 만들기' : '이 설계로 다시 도전'}
        </button>
        <button type="button" onClick={onRecords}>실험실 기록 보기</button>
      </footer>
    </section>
  )
}
