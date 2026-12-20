import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { calendarToJd, jdFromDate, jdToCalendar } from '../../astro/time.js'
import { launchShip } from '../../lab/flight.js'
import { engineExperience, useLabStore } from '../../lab/labStore.js'
import { launchOpportunities } from '../../lab/launchWindows.js'
import { BLUEPRINT_PAYLOAD, makeBlueprint } from '../../lab/blueprint.js'
import { applyFix, DEFAULT_DESIGN, EMPTY_DESIGN, evaluate, fillDesign, missingParts } from '../../lab/mission.js'
import {
  BOOSTERS,
  CRAFT_ENGINES,
  DESTINATIONS,
  ENGINES,
  FIRST_STAGE_ENGINES,
  FUELS,
  HEAT_SHIELDS,
  LANDINGS,
  LAUNCH_SITES,
  MATERIALS,
  MISSION_LIMITS,
  MISSION_TYPES,
  POWERS,
  SHIELDS,
  UPPER_STAGE_ENGINES,
} from '../../lab/parts.js'
import { planFlight, toUT } from '../../lab/trajectory.js'
import { autoSize, DIAMETER_LIMITS, engineRoom, rocketShape, STAGE_LIMITS } from '../../lab/vehicle.js'
import ShipModel, { CraftModel } from '../../scene/lab/ShipModel.jsx'
import { useSimStore } from '../../store/useSimStore.js'
import { formatClock } from '../time/formatDateTime.js'
import Blueprint from './Blueprint.jsx'
import { payloadAdvice, REAL_PAYLOADS } from '../../lab/payload.js'
import { usePayloadLimit } from './usePayloadLimit.js'
import { Choices, Slider, Stepper } from './controls.jsx'
import StylePanel from './StylePanel.jsx'
import { durationText } from './labFormat.js'
import WindowMap from './WindowMap.jsx'

// 만들기 탭: 왼쪽은 실시간 3D 미리보기와 성적표, 오른쪽은 다섯 단계의 설계.

const STEPS = [
  { id: 'goal', name: '목적지' },
  { id: 'launch', name: '발사' },
  { id: 'rocket', name: '로켓' },
  { id: 'craft', name: '탐사선' },
  { id: 'style', name: '꾸미기' },
]

const list = (table, ids = Object.keys(table)) => ids.map((id) => ({ id, ...table[id] }))
const tons = (kg) => (kg >= 1e6 ? `${(kg / 1000).toLocaleString('ko-KR', { maximumFractionDigits: 0 })}톤` : kg >= 1e4 ? `${(kg / 1000).toFixed(0)}톤` : `${Math.round(kg).toLocaleString('ko-KR')} kg`)

/**
 * 실제 오늘의 다음 날 0시(UT). 그 뒤로는 언제든 쏠 수 있다.
 * 시뮬레이션 시각을 기준으로 하면 한 번 발사할 때마다 발사 기회가 미래로 밀려 같은 조건으로 다시 도전할 수 없다.
 */
const tomorrow = () => Math.floor(jdFromDate(new Date()) - 0.5) + 1.5

/** 고른 목적지·임무·탑재량의 추천 설계도. 계산하는 동안은 undefined, 방법이 없으면 null */
function useBlueprint({ destination, mission, payload }, startDay) {
  const key = destination && mission ? [destination, mission, payload ?? BLUEPRINT_PAYLOAD].join('|') : null
  const [made, setMade] = useState({ key: null })
  useEffect(() => {
    if (!key) return
    // 0.5초쯤 걸리므로 화면을 먼저 그리고, 탑재량을 끄는 동안에는 멈출 때까지 기다린다
    const timer = setTimeout(() => {
      const [to, type, weight] = key.split('|')
      setMade({ key, blueprint: makeBlueprint(to, type, Number(weight), startDay) })
    }, 250)
    return () => clearTimeout(timer)
  }, [key, startDay])
  return made.key === key ? made.blueprint : undefined
}

export default function BuildTab() {
  const design = useLabStore((state) => state.design)
  const missions = useLabStore((state) => state.missions)
  const { setDesign, patchDesign } = useLabStore.getState()
  const [step, setStep] = useState('goal')
  const [reached, setReached] = useState(0) // 지금까지 열어 본 가장 뒤 단계
  const panel = useRef(null)
  const [startDay] = useState(tomorrow)
  const [notice, setNotice] = useState(null)
  const [nameMissing, setNameMissing] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const named = design.name.trim() !== ''

  // 저장해 둔 발사일이 지났으면 새 발사 기회를 골라 준다
  useEffect(() => {
    const current = useLabStore.getState().design
    if (!current.destination || !current.mission || current.launchDay === null || current.launchDay >= startDay) return
    const { best } = launchOpportunities(current.destination, current.mission, startDay)
    if (best) patchDesign({ launchDay: best.day, tofDays: best.tof })
  }, [startDay, patchDesign])

  const blueprint = useBlueprint(design, startDay)
  const limit = usePayloadLimit(design.destination, design.mission, startDay)
  const advice = blueprint && design.payload !== null ? payloadAdvice(design.destination, design.payload, blueprint.liftoffMass) : null
  const missing = useMemo(() => missingParts(design), [design])
  // 아직 고르지 않은 것은 추천값으로 채워 미리보기와 어림 계산에만 쓴다. 성공 확률은 모두 고르기 전까지 0%다.
  const draft = useMemo(() => fillDesign(design, blueprint?.design ?? DEFAULT_DESIGN), [design, blueprint])
  const { destination, mission, site, launchDay, tofDays } = draft
  const plan = useMemo(
    () => (launchDay === null ? null : planFlight({ destination, mission, site, launchDay, tofDays })),
    [destination, mission, site, launchDay, tofDays],
  )
  const experience = useMemo(() => engineExperience(missions), [missions])
  const estimate = useMemo(() => evaluate(draft, experience, plan), [draft, experience, plan])
  const shape = useMemo(() => estimate.rocket ?? rocketShape(draft), [estimate, draft])

  const say = (text) => setNotice((previous) => ({ text, at: (previous?.at ?? 0) + 1 }))

  /** 목적지나 임무를 바꾸면 그에 딸린 발사일과 착륙 방식은 다시 고르게 한다 */
  const changeGoal = (changes) => {
    if (Object.entries(changes).every(([key, value]) => design[key] === value)) return
    const next = { ...design, ...changes, launchDay: null, tofDays: null, landing: null }
    if (next.destination && next.mission && !DESTINATIONS[next.destination].missions.includes(next.mission)) next.mission = null
    setDesign(next)
    if (design.launchDay !== null) say('임무가 바뀌어 발사일과 착륙 방식은 다시 골라야 합니다.')
    else setNotice(null)
  }

  const fitRocket = () => {
    const sized = plan && autoSize(draft, plan)
    if (sized) {
      patchDesign({ stages: sized.stages, diameter: sized.diameter })
      say('고른 엔진과 소재에 맞춰 추진제, 엔진 수, 지름을 다시 계산했습니다.')
    } else say('이 엔진 조합으로는 갈 수 없습니다. 단을 늘리거나 탑재량을 줄이거나, 아래 "전부 알아서 맞추기"를 눌러 보세요.')
  }

  const fitAll = () => {
    if (!design.destination || !design.mission) return say('목적지와 임무를 먼저 골라 주세요. 그에 맞춰 나머지를 채워 드립니다.')
    const ready = makeBlueprint(design.destination, design.mission, design.payload ?? BLUEPRINT_PAYLOAD, startDay)
    if (ready) {
      setDesign({ ...structuredClone(ready.design), name: design.name, style: design.style, site: design.site ?? ready.design.site })
      say('추천 설계도대로 발사일부터 엔진까지 모두 채웠습니다. 이제 마음대로 바꿔 보세요.')
    } else say('이 탑재량으로는 보낼 방법을 찾지 못했습니다. 탑재량을 줄이거나 다른 임무를 골라 보세요.')
  }

  const fix = (risk) => {
    setDesign(applyFix(design, risk.fix))
    say(`"${risk.title}" 위험을 줄이도록 설계를 고쳤습니다.`)
  }

  const index = STEPS.findIndex((item) => item.id === step)
  const next = STEPS[index + 1]
  /** 이름이 없으면 이름 칸을 가리키고 멈춘다 */
  const needName = () => {
    if (named) return false
    setNameMissing(true)
    say('우주선 이름을 먼저 지어 주세요. 로켓 그림 위의 칸에 적으면 됩니다.')
    panel.current?.scrollTo({ top: 0 })
    document.querySelector('.lab-name')?.focus()
    return true
  }

  /** to단계보다 앞에 고르지 않은 것이 있으면 그 단계로 가서 알려 준다 */
  const needParts = (to) => {
    const first = missing.find((part) => STEPS.findIndex((item) => item.id === part.step) < to)
    if (!first) return false
    setStep(first.step)
    say(`아직 고르지 않은 것이 있습니다: ${missing.filter((part) => part.step === first.step).map((part) => part.name).join(', ')}`)
    panel.current?.scrollTo({ top: 0 })
    return true
  }

  const move = (to) => {
    if (to > index && (needName() || needParts(to))) return
    setStep(STEPS[to].id)
    setReached(Math.max(reached, to))
    setNotice(null)
    panel.current?.scrollTo({ top: 0 })
    // 좁은 화면에서는 전체가 함께 스크롤된다
    if (panel.current?.parentElement && matchMedia('(max-width: 900px)').matches) panel.current.parentElement.scrollIntoView()
  }

  const reset = () => {
    if (!confirmReset) return setConfirmReset(true)
    setDesign(structuredClone(EMPTY_DESIGN))
    setConfirmReset(false)
    setNameMissing(false)
    setStep(STEPS[0].id)
    setReached(0)
    say('이름, 로켓, 꾸미기까지 모두 비웠습니다. 발사 기록은 그대로 있습니다.')
  }

  const launch = () => {
    if (needName() || needParts(STEPS.length)) return
    if (!launchShip(design)) say('이 조건으로는 비행 경로를 찾지 못했습니다. 발사일이나 비행 기간을 바꿔 보세요.')
  }

  return (
    <div className="lab-build">
      <Scorecard result={estimate} missing={missing} design={design} onFix={fix} onFitAll={fitAll} />
      <div className="lab-left">
        <Preview design={draft} ghost={{ rocket: !design.stages.length, craft: !design.craftEngine }} rocket={shape} step={step} nameMissing={nameMissing && !named} />
        <Blueprint design={design} blueprint={blueprint} limit={limit} advice={advice} step={step} onFill={fitAll} />
      </div>

      <div className="lab-right">
        <nav className="lab-steps" aria-label="설계 단계">
          {STEPS.map((item, i) => (
            <button
              key={item.id}
              type="button"
              className={item.id === step ? 'is-active' : ''}
              aria-current={item.id === step ? 'step' : undefined}
              disabled={i > reached}
              title={i > reached ? '앞 단계를 확인하면 열립니다' : undefined}
              onClick={() => move(i)}
            >
              <b>{i < reached && item.id !== step ? '✓' : i + 1}</b> {item.name}
            </button>
          ))}
        </nav>

        <div className="lab-panel" ref={panel}>
          {notice && (
            <p className="lab-notice" role="status" key={notice.at}>
              {notice.text}
            </p>
          )}
          {step === 'goal' && <GoalPanel design={design} blueprint={blueprint} limit={limit} advice={advice} onGoal={changeGoal} onPatch={patchDesign} onFitAll={fitAll} />}
          {step === 'launch' && <LaunchPanel design={design} plan={design.launchDay === null || design.tofDays === null ? null : plan} startDay={startDay} onPatch={patchDesign} />}
          {step === 'rocket' && <RocketPanel design={design} diameter={draft.diameter} result={estimate} experience={experience} onPatch={patchDesign} onFit={fitRocket} />}
          {step === 'craft' && <CraftPanel design={design} result={estimate} rough={missing.length > 0} onPatch={patchDesign} />}
          {step === 'style' && <StylePanel />}
        </div>

        <footer className="lab-actions">
          {index > 0 && <button type="button" onClick={() => move(index - 1)}>이전</button>}
          <button type="button" onClick={fitAll}>전부 알아서 맞추기</button>
          <button type="button" className={confirmReset ? 'is-danger' : ''} onBlur={() => setConfirmReset(false)} onClick={reset}>
            {confirmReset ? '정말 초기화' : '초기화'}
          </button>
          {next ? (
            <button type="button" className="lab-next" onClick={() => move(index + 1)}>
              다음: {next.name}
            </button>
          ) : (
            <button type="button" className="lab-launch" onClick={launch} disabled={!missing.length && !estimate.rocket}>
              발사하기
            </button>
          )}
        </footer>
      </div>
    </div>
  )
}

// ── 미리보기와 성적표 ─────────────────────────────────────────────────────

function Preview({ design, ghost, rocket, step, nameMissing }) {
  const [choice, setChoice] = useState(null)
  const [fire, setFire] = useState(false)
  // 탐사선 단계에서는 탐사선을, 나머지 단계에서는 로켓을 먼저 보여 준다
  // 단계를 옮기면 직접 고른 것은 잊는다
  const shown = choice?.step === step ? choice.view : step === 'craft' ? 'craft' : 'rocket'
  const setView = (view) => setChoice({ step, view })
  const { patchDesign } = useLabStore.getState()
  return (
    <div className={`lab-preview ${ghost[shown] ? 'is-ghost' : ''}`}>
      <Canvas flat dpr={[1, 2]} camera={{ position: [0, 0.15, 1.75], fov: 42 }}>
        <ambientLight intensity={0.9} />
        <directionalLight position={[3, 4, 5]} intensity={2.6} />
        <directionalLight position={[-4, 1, -3]} intensity={1.1} color="#6fa8ff" />
        <group position={[0, shown === 'craft' ? 0 : -0.5, 0]}>
          {shown === 'craft' ? <CraftModel design={design} burning={fire} /> : rocket && <ShipModel design={design} rocket={rocket} burning={fire} />}
        </group>
        <OrbitControls enablePan={false} autoRotate autoRotateSpeed={1.2} minDistance={0.5} maxDistance={3} />
      </Canvas>
      {ghost[shown] && <p className="lab-ghost">아직 빈 설계입니다.<br />{shown === 'craft' ? '4단계에서 탐사선 엔진을 고르면 나타납니다.' : '3단계에서 로켓 단을 더하면 나타납니다.'}</p>}
      <input
        className={`lab-name ${nameMissing ? 'is-missing' : ''}`}
        aria-invalid={nameMissing}
        value={design.name}
        maxLength={16}
        placeholder="우주선 이름을 지어 주세요 (필수)"
        aria-label="우주선 이름"
        onChange={(event) => patchDesign({ name: event.target.value })}
      />
      <div className="lab-preview-tools">
        <button type="button" className={shown === 'rocket' ? 'is-active' : ''} onClick={() => setView('rocket')}>로켓</button>
        <button type="button" className={shown === 'craft' ? 'is-active' : ''} onClick={() => setView('craft')}>탐사선</button>
        <button type="button" className={fire ? 'is-active' : ''} aria-pressed={fire} onClick={() => setFire(!fire)}>엔진 점화</button>
      </div>
      {rocket && shown === 'rocket' && !ghost.rocket && <span className="lab-preview-size">높이 {rocket.length.toFixed(0)} m{Number.isFinite(rocket.liftoffMass) ? ` · 이륙 무게 ${tons(rocket.liftoffMass)}` : ''}</span>}
    </div>
  )
}

const grade = (p) => (p >= 0.85 ? ['good', '아주 좋음'] : p >= 0.6 ? ['fair', '해 볼 만함'] : p >= 0.25 ? ['poor', '위험함'] : ['bad', '거의 실패'])

function SpeedBar({ rocket, rough = false }) {
  const have = Math.min(rocket.available / (rocket.need * 1.25), 1) * 100
  return (
    <div className="lab-dv" title="로켓 방정식으로 구한 값입니다">
      <span>
        로켓이 낼 수 있는 속도 <b>{rocket.available.toFixed(1)}</b> / 필요한 속도 <b>{rocket.need.toFixed(1)}</b> km/s{rough && ' (어림)'}
      </span>
      <div className="lab-dv-bar">
        <i className={rocket.margin < 0 ? 'is-short' : ''} style={{ width: `${have}%` }} />
        <u style={{ left: '80%' }} />
      </div>
    </div>
  )
}

/** 아직 다 고르지 않은 설계: 확률은 0%이고, 남은 항목을 보여 준다 */
function Unfinished({ result, missing, design, timeZone }) {
  const arrive = design.launchDay !== null && design.tofDays !== null && result.plan ? formatClock(toUT(result.plan.arriveJd), timeZone) : null
  return (
    <div className="lab-score is-empty">
      <div className="lab-score-main">
        <div>
          <span>성공 확률</span>
          <strong aria-live="polite">0%</strong>
          <em>아직 설계 중</em>
        </div>
        <dl>
          <dt>도착지</dt>
          <dd>{design.destination ? `${DESTINATIONS[design.destination].name} ${design.mission ? MISSION_TYPES[design.mission].name : ''}` : '—'}</dd>
          <dt>도착 예정</dt>
          <dd>{arrive ? `${arrive.yearText}. ${arrive.month}. ${arrive.day}.` : '—'}</dd>
        </dl>
      </div>
      {design.stages.length > 0 && result.rocket && <SpeedBar rocket={result.rocket} rough />}
      <h3>더 골라야 할 것 {missing.length}가지</h3>
      <ul className="lab-missing">
        {STEPS.map((step) => {
          const names = missing.filter((part) => part.step === step.id).map((part) => part.name)
          return names.length > 0 && (
            <li key={step.id}>
              <b>{step.name}</b> {names.join(', ')}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Scorecard({ result, missing, design, onFix, onFitAll }) {
  const timeZone = useSimStore((state) => state.timeZone)
  const { plan, rocket, risks, probability, impossible } = result
  if (missing.length) return <Unfinished result={result} missing={missing} design={design} timeZone={timeZone} />
  if (!plan || impossible) {
    return (
      <div className="lab-score is-bad">
        <div className="lab-impossible">
          <strong>이대로는 갈 수 없습니다</strong>
          <p>{plan ? impossible : '이 날짜와 비행 기간으로는 갈 수 있는 길이 없습니다.'}</p>
          <button type="button" onClick={onFitAll}>갈 수 있게 맞추기</button>
        </div>
      </div>
    )
  }
  const [tone, word] = grade(probability)
  const arrive = formatClock(toUT(plan.arriveJd), timeZone)
  const top = [...risks].sort((a, b) => b.p - a.p).slice(0, 3)
  const percentText = probability > 0 && probability < 0.01 ? '1% 미만' : `${Math.round(probability * 100)}%`
  return (
    <div className={`lab-score is-${tone}`}>
      <div className="lab-score-main">
        <div>
          <span>성공 확률</span>
          <strong aria-live="polite">{percentText}</strong>
          <em>{word}</em>
        </div>
        <dl>
          <dt>도착지</dt>
          <dd>{DESTINATIONS[design.destination].name} {MISSION_TYPES[design.mission].name}</dd>
          <dt>도착 예정</dt>
          <dd>{arrive.yearText}. {arrive.month}. {arrive.day}. {arrive.timeText}</dd>
          <dt>비행 기간</dt>
          <dd>{durationText(plan.arriveJd - plan.launchJd)}</dd>
        </dl>
      </div>
      <SpeedBar rocket={rocket} />
      <ul className="lab-risks">
        {top.map((risk) => (
          <li key={risk.id}>
            <span>
              <b>{risk.title}</b> {risk.p < 0.01 ? '1% 미만' : `${Math.round(risk.p * 100)}%`}
              {risk.p > 0.04 && <small>{risk.advice}</small>}
            </span>
            {risk.fix && risk.p > 0.02 && <button type="button" onClick={() => onFix(risk)}>고치기</button>}
          </li>
        ))}
      </ul>
    </div>
  )
}

// ── 단계별 패널 ───────────────────────────────────────────────────────────

const stars = (level) => `난이도 ${'★'.repeat(level)}${'☆'.repeat(5 - level)}`

/** 고른 탑재량에 얼마나 큰 로켓이 필요하고, 현실에서도 할 만한 무게인지 */
function PayloadAdvice({ blueprint, limit, advice }) {
  if (blueprint === null) {
    return (
      <div className="lab-payload is-over" role="status">
        <b>너무 무거워서 보낼 수 없습니다.</b>
        {limit !== null && <p>이 임무에는 최대 {limit.toLocaleString('ko-KR')} kg까지 실을 수 있습니다.</p>}
      </div>
    )
  }
  if (!advice) return <div className="lab-payload" role="status">필요한 로켓 크기를 계산하는 중…</div>
  return (
    <div className={`lab-payload ${advice.heavy ? 'is-heavy' : ''}`} role="status">
      <b>필요한 로켓: 이륙 무게 약 {Number(advice.tons.toPrecision(2)).toLocaleString('ko-KR')}톤 · {advice.rocket}</b>
      {advice.heavy && <p>계산으로는 가능하지만 현실에서는 무리한 무게입니다. {advice.reason}.</p>}
    </div>
  )
}

function GoalPanel({ design, blueprint, limit, advice, onGoal, onPatch, onFitAll }) {
  const destination = DESTINATIONS[design.destination]
  // 안 되는 임무도 숨기지 않고 까닭을 알려 준다
  const missions = list(MISSION_TYPES, ['flyby', 'orbit', 'land']).map((m) =>
    !destination || destination.missions.includes(m.id) ? m : { ...m, disabled: true, meta: `${destination.name}에서는 할 수 없음`, note: MISSION_LIMITS[design.destination][m.id] },
  )
  return (
    <>
      <p className="lab-lead">어디로, 무엇을 하러 갈까요? 처음이라면 달을 고르고 임무를 정한 뒤 <button type="button" onClick={onFitAll}>전부 알아서 맞추기</button>를 눌러 보세요.</p>
      <Choices label="목적지" options={list(DESTINATIONS).map((d) => ({ ...d, meta: stars(d.level) }))} value={design.destination} onChange={(id) => onGoal({ destination: id })} />
      <Choices label="임무" options={missions} value={design.mission} onChange={(id) => onGoal({ mission: id })} />
      <Slider
        label="탑재량 (과학 장비 무게)"
        value={design.payload}
        min={50}
        max={5000}
        log
        unit="kg"
        hint={`무거울수록 많은 실험을 하지만 로켓이 커집니다.${destination ? ` 실제로 ${destination.name}에 간 ${REAL_PAYLOADS[design.destination].name}: 약 ${REAL_PAYLOADS[design.destination].mass.toLocaleString('ko-KR')} kg` : ''}`}
        onChange={(payload) => onPatch({ payload: Math.round(payload) })}
      />
      {design.payload !== null && destination && design.mission && <PayloadAdvice blueprint={blueprint} limit={limit} advice={advice} />}
    </>
  )
}

const toInput = (jd) => {
  const c = jdToCalendar(jd + 1e-6)
  return `${String(c.year).padStart(4, '0')}-${String(c.month).padStart(2, '0')}-${String(c.day).padStart(2, '0')}`
}

function LaunchPanel({ design, plan, startDay, onPatch }) {
  const timeZone = useSimStore((state) => state.timeZone)
  const destination = DESTINATIONS[design.destination]
  const launch = plan && formatClock(toUT(plan.launchJd), timeZone)
  return (
    <>
      <p className="lab-lead">지구와 목적지가 알맞게 놓이는 때에만 적은 연료로 갈 수 있습니다. 그때를 발사 기회라고 합니다.</p>
      <WindowMap
        key={`${design.destination}${design.mission}`}
        destination={design.destination}
        mission={design.mission}
        startDay={startDay}
        launchDay={design.launchDay}
        tofDays={design.tofDays}
        onPick={(launchDay, tofDays) => onPatch({ launchDay, tofDays })}
      />
      <div className="lab-row">
        <label className="lab-date">
          <span>발사일</span>
          <input
            type="date"
            value={design.launchDay === null ? '' : toInput(design.launchDay)}
            min={toInput(startDay)}
            onChange={(event) => {
              const [year, month, day] = event.target.value.split('-').map(Number)
              if (!year || year < 1800 || year > 2900) return
              onPatch({ launchDay: Math.max(calendarToJd({ year, month, day }), startDay) })
            }}
          />
        </label>
        <Slider
          label="비행 기간"
          value={design.tofDays}
          min={destination.tof[0]}
          max={destination.tof[1]}
          step={destination.step}
          format={durationText}
          hint="짧으면 빨리 도착하지만 더 빠르게 출발하고 더 세게 멈춰야 합니다."
          onChange={(tofDays) => onPatch({ tofDays: Number(tofDays.toFixed(2)) })}
        />
      </div>
      {plan && (
        <p className="lab-fact">
          발사 시각은 발사장이 목적지 쪽 궤도면을 지나는 <b>{launch.month}월 {launch.day}일 {launch.timeText}</b>입니다 (지구가 돌기 때문에 날마다 정해진 때가 있습니다).
          지구를 떠나는 데 <b>{plan.injectionDv.toFixed(2)} km/s</b>, 도착할 때 속도는 <b>{plan.arrivalSpeed.toFixed(1)} km/s</b>입니다.
        </p>
      )}
      <Choices
        label="발사장"
        options={list(LAUNCH_SITES).map((site) => ({ ...site, meta: `${site.country} · 북위 ${site.latitude.toFixed(0)}°` }))}
        value={design.site}
        onChange={(site) => onPatch({ site })}
      />
    </>
  )
}

const engineMeta = (engine) => `추력 ${Math.round((engine.thrustSL ?? engine.thrustVac) / 9.81).toLocaleString('ko-KR')}톤 · 효율 ${engine.ispVac}초`

function RocketPanel({ design, diameter, result, experience, onPatch, onFit }) {
  const { rocket } = result
  const setStage = (index, changes) => onPatch({ stages: design.stages.map((stage, i) => (i === index ? { ...stage, ...changes } : stage)) })
  const count = design.stages.length
  const twr = rocket?.liftoffTwr ?? 0
  return (
    <>
      <p className="lab-lead">
        아랫단은 힘이, 윗단은 효율이 중요합니다. 추력 대 무게비는 1.2~1.8, 남는 속도는 필요한 속도의 3% 정도가 알맞습니다. 숫자가 어렵다면{' '}
        <button type="button" onClick={onFit}>로켓 크기만 맞추기</button>를 누르세요.
      </p>
      {count > 0 && <div className="lab-gauge" data-state={twr < 1.2 ? 'low' : twr > 1.95 ? 'high' : 'ok'}>
        이륙할 때 추력 대 무게비 <b>{twr.toFixed(2)}</b> {twr < 1 ? '— 뜨지 못합니다' : twr < 1.2 ? '— 힘이 모자랍니다' : twr > 1.95 ? '— 너무 세게 밀어 동체에 무리가 갑니다' : '— 알맞습니다'}
      </div>}

      {[...design.stages.keys()].map((i) => {
        const stage = design.stages[i]
        const engine = ENGINES[stage.engine]
        const room = engineRoom(stage.engine, diameter)
        const stats = rocket?.stages[i]
        const flown = experience[stage.engine] ?? 0
        return (
          <section key={i} className="lab-stage">
            <header>
              <h3>{i + 1}단</h3>
              {stats && <span>속도 +{stats.dv.toFixed(1)} km/s · {Math.round(stats.burnSeconds)}초 연소</span>}
              {i === count - 1 && (
                <button type="button" onClick={() => onPatch({ stages: design.stages.slice(0, -1) })}>이 단 빼기</button>
              )}
            </header>
            <label className="lab-select">
              <span>엔진</span>
              <select value={stage.engine} onChange={(event) => setStage(i, { engine: event.target.value })}>
                {(i === 0 ? FIRST_STAGE_ENGINES : UPPER_STAGE_ENGINES).map((id) => (
                  <option key={id} value={id}>
                    {ENGINES[id].name} ({ENGINES[id].maker}) — {engineMeta(ENGINES[id])}
                  </option>
                ))}
              </select>
            </label>
            <p className="lab-engine-note">
              {engine.note} 연료: {FUELS[engine.fuel].name}. 1개 고장 확률 {(engine.fail * 100).toFixed(1)}%
              {flown > 0 && ` (${flown}번 쏘아 본 경험으로 더 낮아졌습니다)`}
            </p>
            <div className="lab-row">
              <Stepper label="엔진 수" value={stage.count} min={1} max={STAGE_LIMITS[i].count} onChange={(value) => setStage(i, { count: value })} />
              <Slider label="추진제" value={stage.prop} min={STAGE_LIMITS[i].prop[0]} max={STAGE_LIMITS[i].prop[1]} log unit="톤" onChange={(prop) => setStage(i, { prop })} />
            </div>
            {i === 0 && stage.count > room && <p className="lab-warn">지름 {diameter} m에는 이 엔진이 {room}개까지 들어갑니다.</p>}
          </section>
        )
      })}
      {count < 3 && (
        <button
          type="button"
          className="lab-add"
          onClick={() => onPatch({ stages: [...design.stages, count === 0 ? { engine: 'merlin', count: 1, prop: 50 } : count === 1 ? { engine: 'merlinVac', count: 1, prop: 90 } : { engine: 'rl10', count: 1, prop: 15 }] })}
        >
          + {count + 1}단 더하기 {count === 0 ? '(여기서 시작하세요)' : '(다 쓴 통을 버리면 더 빨라집니다)'}
        </button>
      )}

      <Choices
        label="보조 로켓"
        compact
        options={Object.entries(BOOSTERS).flatMap(([id, booster]) => booster.counts.map((n) => ({ id: `${id}:${n}`, name: n ? `${booster.name} ${n}개` : '없음' })))}
        value={design.booster && `${design.booster}:${design.booster === 'none' ? 0 : design.boosterCount}`}
        onChange={(value) => {
          const [booster, n] = value.split(':')
          onPatch({ booster, boosterCount: Number(n) })
        }}
      />
      <Choices
        label="몸체 소재"
        options={list(MATERIALS).map((m) => ({ ...m, meta: `탱크 무게 ${Math.round(m.mass * 100)}%` }))}
        value={design.material}
        onChange={(material) => onPatch({ material })}
      />
      <Slider
        label="로켓 지름"
        value={design.diameter}
        min={DIAMETER_LIMITS[0]}
        max={DIAMETER_LIMITS[1]}
        step={0.1}
        unit="m"
        hint={rocket ? `길이는 지름의 ${rocket.slenderness.toFixed(1)}배입니다. 15배를 넘으면 휘기 쉽습니다.` : undefined}
        onChange={(diameter) => onPatch({ diameter: Number(diameter.toFixed(1)) })}
      />
    </>
  )
}

function CraftPanel({ design, result, rough, onPatch }) {
  const destination = DESTINATIONS[design.destination]
  const { craft, plan } = result
  const powerAt = (power) => power.fixed ?? (power.solar * 0.8) / (design.destination === 'moon' ? 1 : destination.sunAU) ** 2
  return (
    <>
      <p className="lab-lead">로켓이 지구를 떠나보낸 뒤 혼자 여행할 탐사선입니다. 여기서 1 kg이 늘면 로켓은 수십 kg이 늘어납니다.</p>
      {craft?.feasible && design.craftEngine && (
        <p className="lab-fact">
          탐사선 무게 <b>{tons(craft.wet)}</b> (그중 연료 {tons(craft.propellant)}) · 도착해서 쓸 속도 변화 <b>{craft.need.toFixed(2)} km/s</b> · 전력 <b>{Math.round(craft.powerHave)} W</b> / 필요 {Math.round(craft.powerNeed)} W{rough && ' (고르지 않은 것은 추천값으로 어림)'}
        </p>
      )}
      <Choices
        label="탐사선 엔진"
        options={list(CRAFT_ENGINES).map((engine) => ({ ...engine, meta: `효율 ${engine.isp}초 · 엔진 ${engine.mass.toLocaleString('ko-KR')} kg` }))}
        value={design.craftEngine}
        onChange={(craftEngine) => onPatch({ craftEngine })}
      />
      <Slider label="예비 연료" value={design.reserve} min={0} max={50} unit="%" hint="가는 길을 고치느라 연료를 더 쓸 때를 대비합니다. 15% 이상이면 안심입니다." onChange={(reserve) => onPatch({ reserve })} />
      {design.mission === 'land' && (
        <>
          <Choices
            label={`착륙 방식 — ${destination.atmosphere ? `${destination.name}에는 공기가 있어 낙하산을 쓸 수 있습니다` : `${destination.name}에는 공기가 없습니다`}`}
            options={list(LANDINGS).map((landing) => ({ ...landing, meta: `착지 한계 초속 ${landing.limit} m` }))}
            value={design.landing}
            onChange={(landing) => onPatch({ landing })}
          />
          {destination.atmosphere && plan && (
            <Choices
              label={`열 차폐막 — 들어갈 때 ${Math.round(craft?.heat ?? 0)} W/cm²의 열을 받습니다`}
              compact
              options={list(HEAT_SHIELDS).map((shield) => ({ id: shield.id, name: `${shield.name} (${shield.limit}까지)` }))}
              value={design.heatShield}
              onChange={(heatShield) => onPatch({ heatShield })}
            />
          )}
        </>
      )}
      <Choices
        label="전력"
        options={list(POWERS).map((power) => ({ ...power, meta: `${destination.name}에서 ${Math.round(powerAt(power)).toLocaleString('ko-KR')} W · ${power.mass} kg` }))}
        value={design.power}
        onChange={(power) => onPatch({ power })}
      />
      <Choices
        label="충돌·방사선 방호"
        options={list(SHIELDS).map((shield) => ({ ...shield, meta: `무게 +${Math.round(shield.fraction * 100)}%` }))}
        value={design.shield}
        onChange={(shield) => onPatch({ shield })}
      />
      <Choices
        label="예비 장비"
        options={[
          { id: 'yes', name: '컴퓨터·밸브를 두 벌씩', meta: '무게 +12%', note: '하나가 고장 나도 나머지로 버틴다. 몇 년씩 걸리는 여행에는 꼭 필요하다.' },
          { id: 'no', name: '한 벌만', meta: '가장 가벼움', note: '며칠짜리 달 여행이라면 걸어 볼 만하다.' },
        ]}
        value={design.redundancy === null ? null : design.redundancy ? 'yes' : 'no'}
        onChange={(value) => onPatch({ redundancy: value === 'yes' })}
      />
    </>
  )
}
