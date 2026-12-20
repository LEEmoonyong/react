import { AU_KM } from '../../astro/constants.js'
import { utToTT } from '../../astro/time.js'
import { BODIES } from '../../data/bodies.js'
import { BODY_INFO, KIND_LABEL } from '../../data/bodyInfo.js'
import { useSimStore } from '../../store/useSimStore.js'
import { useClock } from '../time/useClock.js'
import { isShipKey } from '../../lab/labStore.js'
import { SKY_OBJECT_IDS } from '../../sim/groundState.js'
import { focusBody } from '../focusBody.js'
import ObserverRows from './ObserverRows.jsx'
import { isPlanetKey, isStarKey } from '../../sim/nearbyStars.js'
import SpacecraftInfo from './SpacecraftInfo.jsx'
import ShipInfoPanel from './ShipInfoPanel.jsx'
import StarInfoPanel from './StarInfoPanel.jsx'
import GalaxyInfoPanel from './GalaxyInfoPanel.jsx'
import PlanetInfoPanel from './PlanetInfoPanel.jsx'
import { isGalaxyKey } from '../../sim/galaxyScene.js'
import { bodyStats, keplerSteps } from './bodyStats.js'
import {
  formatArcseconds,
  formatDistanceAU,
  formatDurationSeconds,
  formatKoreanNumber,
  formatPeriodDays,
  formatRadiusKm,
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

// 모행성별 가까운 점·먼 점 이름 (태양은 근일점·원일점)
const APSIS_LABEL = { sun: '근일점 / 원일점', earth: '근지점 / 원지점', jupiter: '근목점 / 원목점' }

export default function InfoPanel() {
  const selectedId = useSimStore((state) => state.selectedId)
  const followId = useSimStore((state) => state.followId)
  const ground = useSimStore((state) => state.cameraMode === 'ground')
  const site = useSimStore((state) => state.observerSite)
  const { jdUT } = useClock() // 초당 약 10번 갱신

  if (!selectedId) return null
  if (isShipKey(selectedId)) return <ShipInfoPanel id={selectedId} />
  if (isStarKey(selectedId)) return <StarInfoPanel starKey={selectedId} />
  if (isGalaxyKey(selectedId)) return <GalaxyInfoPanel />
  if (isPlanetKey(selectedId)) return <PlanetInfoPanel planetKey={selectedId} />

  const body = BODIES[selectedId]
  const info = BODY_INFO[selectedId]
  const jdTT = utToTT(jdUT)
  const isSpacecraft = body.kind === 'spacecraft'
  const stats = isSpacecraft ? {} : bodyStats(selectedId, jdUT, jdTT)
  const steps = isSpacecraft ? null : keplerSteps(selectedId, jdTT)
  const { setFollowId, clearSelection } = useSimStore.getState()
  const inSky = ground && SKY_OBJECT_IDS.includes(selectedId)
  const following = followId === selectedId
  const parentName = stats.parentId ? BODIES[stats.parentId].name : null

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
        <button type="button" onClick={() => focusBody(selectedId)} title="단축키 G">
          {inSky ? '하늘에서 찾기' : '이 천체로 이동'}
        </button>
        {!ground && (
          <button
            type="button"
            className={following ? 'is-active' : ''}
            onClick={() => setFollowId(following ? null : selectedId)}
          >
            {following ? '따라가는 중' : '따라가기'}
          </button>
        )}
      </div>

      {ground && !isSpacecraft && <ObserverRows id={selectedId} site={site} jdUT={jdUT} />}

      {isSpacecraft ? (
        <SpacecraftInfo id={selectedId} jdUT={jdUT} />
      ) : (
        <>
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
                  {parentName && <Row label={`${parentName}까지`}>{`${formatKoreanNumber(stats.parentDistanceKm)} km`}</Row>}
                  {stats.phase && (
                    <Row label="위상">
                      {`${stats.phase.name} · ${Math.round(stats.phase.illuminatedFraction * 100)}% 밝음 · 월령 약 ${stats.phase.ageDays.toFixed(1)}일`}
                    </Row>
                  )}
                  <Row label="태양까지">{formatDistanceAU(stats.sunDistanceAU)}</Row>
                  {stats.earthDistanceAU !== null && stats.parentId !== 'earth' && (
                    <Row label="지구까지">{formatDistanceAU(stats.earthDistanceAU)}</Row>
                  )}
                  <Row label="태양빛 도달">{formatDurationSeconds(stats.lightTimeFromSunSeconds)}</Row>
                  <Row label={parentName ? `공전 속도(${parentName} 기준)` : '공전 속도'}>
                    {`${stats.speedKmS.toFixed(2)} km/s (시속 ${formatKoreanNumber(stats.speedKmS * 3600)} km)`}
                  </Row>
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
              <Row label="반지름">{formatRadiusKm(body.radiusKm)}</Row>
              <Row label="질량">{info.massKg && `${formatScientific(info.massKg)} kg`}</Row>
              <Row label="평균 밀도">{info.densityKgM3 && `${formatKoreanNumber(info.densityKgM3)} kg/m³`}</Row>
              <Row label="표면 중력">{info.gravityMS2 && `${info.gravityMS2} m/s²`}</Row>
              <Row label="탈출 속도">{info.escapeKmS && `${info.escapeKmS} km/s`}</Row>
              <Row label="자전 주기">{formatRotationHours(stats.rotationHours)}</Row>
              {selectedId !== 'sun' && (
                <>
                  <Row label="공전 주기">
                    {stats.unbound ? '없음 (태양계를 벗어나는 궤도)' : formatPeriodDays(stats.periodDays)}
                  </Row>
                  <Row label="자전축 기울기">{deg(stats.obliquityDeg, 1)}</Row>
                  <Row label="궤도 이심률">{stats.eccentricity.toFixed(4)}</Row>
                  <Row label={parentName ? '궤도 경사(황도 기준)' : '궤도 경사'}>{deg(stats.inclinationDeg)}</Row>
                  {parentName ? (
                    <Row label={APSIS_LABEL[stats.parentId] ?? '가장 가까울 때 / 멀 때'}>
                      {`${formatKoreanNumber(stats.perihelionAU * AU_KM)} / ${formatKoreanNumber(stats.aphelionAU * AU_KM)} km`}
                    </Row>
                  ) : (
                    <Row label={APSIS_LABEL.sun}>
                      {stats.unbound
                        ? `${stats.perihelionAU.toFixed(3)} AU / 없음`
                        : `${stats.perihelionAU.toFixed(3)} / ${stats.aphelionAU.toFixed(3)} AU`}
                    </Row>
                  )}
                </>
              )}
              <Row label={selectedId === 'sun' ? '표면 온도' : '평균 기온'}>
                {info.meanTempC === null ? null : `${formatKoreanNumber(info.meanTempC)}°C`}
              </Row>
              <Row label="위성">{info.moons}</Row>
            </dl>
          </section>

          {steps && (
            <details className="info-steps">
              <summary>어떻게 계산하나요?</summary>
              <ol>
                <li>
                  {steps.source}: 긴반지름 a ={' '}
                  {steps.centerId === 'sun' ? `${steps.a.toFixed(4)} AU` : `${formatKoreanNumber(steps.a * AU_KM)} km`}, 이심률 e ={' '}
                  {steps.e.toFixed(5)}
                </li>
                <li>평균근점이각 M = {deg(steps.M, 3)} (시간에 비례해 일정하게 늘어나는 각)</li>
                <li>
                  케플러 방정식 E − e·sin E = M 을 풀면 이심근점이각 E = {deg(steps.E, 3)}
                </li>
                <li>진근점이각(실제 궤도상 각도) ν = {deg(steps.nu, 3)}</li>
                <li>
                  {BODIES[steps.centerId].name}까지 거리 r = a(1 − e·cos E) ={' '}
                  {steps.centerId === 'sun' ? `${steps.r.toFixed(5)} AU` : `${formatKoreanNumber(steps.r * AU_KM)} km`}
                </li>
              </ol>
              <p>
                {steps.kind === 'osculating'
                  ? `${BODIES[steps.centerId].name} 중심에서 지금 위치·속도로 구한 궤도(접촉 궤도)라 화면의 위치와 일치합니다. 태양과 다른 천체의 인력 때문에 궤도 요소가 계속 바뀌므로 궤도선을 자주 다시 그립니다.`
                  : steps.differenceArcsec < 0.01
                  ? '화면의 위치도 이 궤도 요소로 계산합니다.'
                  : `화면에 쓰는 정밀 계산과의 차이: 방향 ${formatArcseconds(steps.differenceArcsec)}, 거리 ${formatKoreanNumber(steps.differenceKm)} km. 다른 행성의 인력(섭동) 때문에 궤도가 조금씩 바뀌어 생기는 차이입니다.`}
              </p>
            </details>
          )}
        </>
      )}
    </aside>
  )
}
