import { DISCOVERY_METHOD_KO, habitableZoneStatus, keplerPeriodDays, planetKind } from '../../astro/exoplanets.js'
import { LIGHT_YEAR_AU } from '../../astro/stars.js'
import { planetDisplayName } from '../../sim/exoplanetScene.js'
import { useNearbyStars } from '../../sim/nearbyStars.js'
import { useSimStore } from '../../store/useSimStore.js'
import { formatPeriodDays } from './format.js'

// 외계행성 정보: 공전 주기·궤도, 크기·질량, 생명 가능 지대, 발견 방법, 케플러 제3법칙으로 주기 확인.

function Row({ label, children }) {
  if (children === null || children === undefined) return null
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

const HZ_TEXT = {
  inside: '생명 가능 지대 안 — 표면에 액체 물이 있을 수 있는 거리입니다.',
  hot: '생명 가능 지대보다 안쪽 — 물이 끓어 없어질 만큼 뜨겁습니다.',
  cold: '생명 가능 지대보다 바깥쪽 — 물이 얼 만큼 춥습니다.',
}

export default function PlanetInfoPanel({ planetKey }) {
  const { planetByKey, systemById, byKey } = useNearbyStars()
  const followId = useSimStore((state) => state.followId)
  const { goto, setFollowId, clearSelection } = useSimStore.getState()
  const planet = planetByKey.get(planetKey)
  const system = planet && systemById.get(planet.systemId)
  const star = system && byKey.get(system.starKey)

  if (!planet || !star) {
    return (
      <aside className="info-panel">
        <p className="info-description">외계행성 목록을 불러오는 중입니다…</p>
      </aside>
    )
  }

  const name = planetDisplayName(planet)
  const kind = planetKind(planet.radiusEarth)
  const following = followId === planetKey
  const lightYears = star.distanceAU / LIGHT_YEAR_AU
  const zone = habitableZoneStatus(planet.aAU, system.habitableZone)
  const computedPeriod = system.mass ? keplerPeriodDays(planet.aAU, system.mass) : null
  const minimumMass = planet.massKind && /sin/i.test(planet.massKind)

  return (
    <aside className="info-panel" aria-label={`${name} 정보`}>
      <header>
        <div>
          <h2>{name}</h2>
          <span className="info-kind">외계행성 · {kind.name}</span>
        </div>
        <button type="button" className="info-close" onClick={clearSelection} aria-label="닫기" title="닫기 (Esc)">
          ✕
        </button>
      </header>

      <p className="info-description">
        {lightYears.toFixed(1)}광년 떨어진 {star.name} 둘레를 {formatPeriodDays(planet.periodDays)}마다 도는 행성입니다.
        {zone ? ` ${HZ_TEXT[zone]}` : ''}
      </p>

      <div className="info-actions">
        <button type="button" onClick={() => goto(planetKey)}>
          이동
        </button>
        <button type="button" className={following ? 'is-active' : ''} onClick={() => setFollowId(following ? null : planetKey)}>
          {following ? '따라가는 중' : '따라가기'}
        </button>
        <button type="button" onClick={() => goto(system.starKey)}>
          행성계 보기
        </button>
      </div>

      <section>
        <h3>궤도</h3>
        <dl>
          <Row label="공전 주기">{formatPeriodDays(planet.periodDays)}</Row>
          <Row label="별까지 (긴반지름)">{`${planet.aAU.toPrecision(3)} AU${planet.aDerived ? ' (주기로 계산)' : ''}`}</Row>
          <Row label="이심률">{planet.e.toFixed(3)}</Row>
          <Row label="궤도 기울기">
            {planet.inclinationDeg === null ? '알 수 없음 (그림은 90°)' : `${planet.inclinationDeg.toFixed(1)}° (지구에서 본 하늘 기준)`}
          </Row>
          <Row label="별 앞을 지나감">{planet.transiting ? '예 — 지구에서 식 현상이 보입니다' : '아니요'}</Row>
        </dl>
      </section>

      <section>
        <h3>행성</h3>
        <dl>
          <Row label="반지름 (지구 = 1)">{planet.radiusEarth ? `${planet.radiusEarth.toFixed(2)}${planet.radiusEstimated ? ' (질량으로 어림)' : ''}` : null}</Row>
          <Row label={minimumMass ? '최소 질량 (지구 = 1)' : '질량 (지구 = 1)'}>{planet.massEarth ? planet.massEarth.toPrecision(3) : null}</Row>
          <Row label="평형 온도">{planet.eqTempK ? `${planet.eqTempK} K (${Math.round(planet.eqTempK - 273.15)}°C)` : null}</Row>
          <Row label="발견">
            {planet.discoveryYear ? `${planet.discoveryYear}년 · ${DISCOVERY_METHOD_KO[planet.discoveryMethod] ?? planet.discoveryMethod}` : null}
          </Row>
          <Row label="목록 이름">{planet.archiveName}</Row>
        </dl>
        {minimumMass && <p className="info-note-muted">시선 속도로 찾은 행성은 궤도 기울기를 몰라 최소 질량만 압니다.</p>}
      </section>

      {computedPeriod && (
        <details className="info-steps">
          <summary>케플러 제3법칙으로 주기 확인</summary>
          <p>
            P = 2π√(a³ / GM★) 에 긴반지름 a = {planet.aAU.toPrecision(3)} AU, 별 질량 M★ = 태양의 {system.mass}배를 넣으면{' '}
            <strong>{formatPeriodDays(computedPeriod)}</strong>입니다. 관측 자료의 주기는 {formatPeriodDays(planet.periodDays)}로{' '}
            {(Math.abs(computedPeriod / planet.periodDays - 1) * 100).toFixed(1)}% 차이입니다. 태양계 행성과 같은 계산입니다.
          </p>
          <p>
            궤도의 기울기는 지구에서 본 하늘 기준이고, 궤도가 하늘에서 어느 쪽으로 누웠는지(승교점 경도)는 알 수 없어 한
            방향으로 그렸습니다. 행성의 위치는 {planet.transitMidBJD ? '관측된 통과 시각을 기준으로' : '위상을 몰라 임의의 시점부터'}{' '}
            계산합니다.
          </p>
        </details>
      )}
    </aside>
  )
}
