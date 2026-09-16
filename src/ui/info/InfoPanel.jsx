import { utToTT } from '../../astro/time.js'
import { BODIES } from '../../data/bodies.js'
import { BODY_INFO, KIND_LABEL } from '../../data/bodyInfo.js'
import { useSimStore } from '../../store/useSimStore.js'
import { useClock } from '../time/useClock.js'
import { bodyStats, keplerSteps } from './bodyStats.js'
import {
  formatArcseconds,
  formatDistanceAU,
  formatDurationSeconds,
  formatKoreanNumber,
  formatPeriodDays,
  formatRotationHours,
  formatScientific,
} from './format.js'

const QUALITY_NOTE = {
  reduced: '이 시기는 근사 계산이라 위치 오차가 커질 수 있습니다.',
  'out-of-range': '계산 모델이 보장하는 기간(기원전 3000년~서기 3000년)을 벗어났습니다.',
}

function Row({ label, children }) {
  if (children === null || children === undefined) return null
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

const deg = (value, digits = 2) => `${value.toFixed(digits)}도`

export default function InfoPanel() {
  const selectedId = useSimStore((state) => state.selectedId)
  const followId = useSimStore((state) => state.followId)
  const { jdUT } = useClock() // 초당 약 10번 갱신

  if (!selectedId) return null

  const body = BODIES[selectedId]
  const info = BODY_INFO[selectedId]
  const jdTT = utToTT(jdUT)
  const stats = bodyStats(selectedId, jdUT, jdTT)
  const steps = keplerSteps(selectedId, jdTT)
  const { goto, setFollowId, clearSelection } = useSimStore.getState()
  const following = followId === selectedId

  return (
    <aside className="info-panel" aria-label={`${body.name} 정보`}>
      <header>
        <div>
          <h2>{body.name}</h2>
          <span className="info-kind">{KIND_LABEL[body.kind]}</span>
        </div>
        <button type="button" className="info-close" onClick={clearSelection} aria-label="닫기" title="닫기 (Esc)">
          ✕
        </button>
      </header>

      <p className="info-description">{info.description}</p>

      <div className="info-actions">
        <button type="button" onClick={() => goto(selectedId)} title="단축키 G">
          이 천체로 이동
        </button>
        <button
          type="button"
          className={following ? 'is-active' : ''}
          onClick={() => setFollowId(following ? null : selectedId)}
        >
          {following ? '따라가는 중' : '따라가기'}
        </button>
      </div>

      <section>
        <h3>지금</h3>
        <dl>
          {selectedId === 'sun' ? (
            <>
              <Row label="지구까지">{formatDistanceAU(stats.earthDistanceAU)}</Row>
              <Row label="빛이 지구까지">{formatDurationSeconds(stats.lightTimeToEarthSeconds)}</Row>
            </>
          ) : (
            <>
              <Row label="태양까지">{formatDistanceAU(stats.sunDistanceAU)}</Row>
              {stats.earthDistanceAU !== null && <Row label="지구까지">{formatDistanceAU(stats.earthDistanceAU)}</Row>}
              <Row label="태양빛 도달">{formatDurationSeconds(stats.lightTimeFromSunSeconds)}</Row>
              <Row label="공전 속도">{`${stats.speedKmS.toFixed(2)} km/s (시속 ${formatKoreanNumber(stats.speedKmS * 3600)} km)`}</Row>
            </>
          )}
        </dl>
        {stats.source && QUALITY_NOTE[stats.source.quality] && (
          <p className="info-note">{QUALITY_NOTE[stats.source.quality]}</p>
        )}
      </section>

      <section>
        <h3>기본 정보</h3>
        <dl>
          <Row label="반지름">{`${formatKoreanNumber(body.radiusKm)} km`}</Row>
          <Row label="질량">{`${formatScientific(info.massKg)} kg`}</Row>
          <Row label="평균 밀도">{info.densityKgM3 && `${formatKoreanNumber(info.densityKgM3)} kg/m³`}</Row>
          <Row label="표면 중력">{info.gravityMS2 && `${info.gravityMS2} m/s²`}</Row>
          <Row label="탈출 속도">{info.escapeKmS && `${info.escapeKmS} km/s`}</Row>
          <Row label="자전 주기">{formatRotationHours(stats.rotationHours)}</Row>
          {selectedId !== 'sun' && (
            <>
              <Row label="공전 주기">{formatPeriodDays(stats.periodDays)}</Row>
              <Row label="자전축 기울기">{deg(stats.obliquityDeg, 1)}</Row>
              <Row label="궤도 이심률">{stats.eccentricity.toFixed(4)}</Row>
              <Row label="궤도 경사">{deg(stats.inclinationDeg)}</Row>
              <Row label="근일점 / 원일점">{`${stats.perihelionAU.toFixed(3)} / ${stats.aphelionAU.toFixed(3)} AU`}</Row>
            </>
          )}
          <Row label={selectedId === 'sun' ? '표면 온도' : '평균 기온'}>{`${formatKoreanNumber(info.meanTempC)}°C`}</Row>
          <Row label="위성">{info.moons}</Row>
        </dl>
      </section>

      {steps && (
        <details className="info-steps">
          <summary>어떻게 계산하나요?</summary>
          <ol>
            <li>
              {steps.source}: 긴반지름 a = {steps.a.toFixed(4)} AU, 이심률 e = {steps.e.toFixed(5)}
            </li>
            <li>평균근점이각 M = {deg(steps.M, 3)} (시간에 비례해 일정하게 늘어나는 각)</li>
            <li>
              케플러 방정식 E − e·sin E = M 을 풀면 이심근점이각 E = {deg(steps.E, 3)}
            </li>
            <li>진근점이각(실제 궤도상 각도) ν = {deg(steps.nu, 3)}</li>
            <li>
              태양까지 거리 r = a(1 − e·cos E) = {steps.r.toFixed(5)} AU
            </li>
          </ol>
          <p>
            {steps.differenceArcsec < 0.01
              ? '화면의 위치도 이 궤도 요소로 계산합니다.'
              : `화면에 쓰는 정밀 계산과의 차이: 방향 ${formatArcseconds(steps.differenceArcsec)}, 거리 ${formatKoreanNumber(steps.differenceKm)} km. 다른 행성의 인력(섭동) 때문에 궤도가 조금씩 바뀌어 생기는 차이입니다.`}
          </p>
        </details>
      )}
    </aside>
  )
}
