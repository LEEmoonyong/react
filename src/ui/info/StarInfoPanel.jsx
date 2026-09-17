import { habitableZoneStatus, planetKind } from '../../astro/exoplanets.js'
import { galacticLonLat } from '../../astro/galaxy.js'
import { LIGHT_YEAR_AU, SUN_ABSOLUTE_MAGNITUDE, apparentMagnitude, raDecOf, spectralClassName } from '../../astro/stars.js'
import constellationData from '../../data/sky/constellations.json'
import { useNearbyStars } from '../../sim/nearbyStars.js'
import { useSimStore } from '../../store/useSimStore.js'
import { formatKoreanNumber } from './format.js'

// 근처 항성 정보: 거리(광년)·빛이 오는 시간, 분광형, 밝기, 태양과 비교, 그 별에서 본 태양.

const CONSTELLATION_KO = Object.fromEntries(constellationData.map((c) => [c.abbr, c.ko]))

function Row({ label, children }) {
  if (children === null || children === undefined) return null
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

const magnitudeText = (mag) => `${mag.toFixed(2)}등급`

export default function StarInfoPanel({ starKey }) {
  const { byKey, systemByStarKey } = useNearbyStars()
  const system = systemByStarKey.get(starKey)
  const star = byKey.get(starKey)
  const followId = useSimStore((state) => state.followId)
  const { goto, setFollowId, clearSelection } = useSimStore.getState()

  if (!star) {
    return (
      <aside className="info-panel">
        <p className="info-description">별 목록을 불러오는 중입니다…</p>
      </aside>
    )
  }

  const lightYears = star.distanceAU / LIGHT_YEAR_AU
  const following = followId === starKey
  const sunFromStar = raDecOf({ x: -star.position.x, y: -star.position.y, z: -star.position.z })
  const sunMagnitude = apparentMagnitude(SUN_ABSOLUTE_MAGNITUDE, star.distanceAU)
  const galactic = galacticLonLat(star.position)
  const english = [star.proper, star.bayerFlamsteed?.replace(/\s+/g, ' '), star.gliese, star.hip && `HIP ${star.hip}`].filter(Boolean)

  return (
    <aside className="info-panel" aria-label={`${star.name} 정보`}>
      <header>
        <div>
          <h2>{star.name}</h2>
          <span className="info-kind">별 · {CONSTELLATION_KO[star.constellation] ?? star.constellation ?? '별자리 미상'}</span>
        </div>
        <button type="button" className="info-close" onClick={clearSelection} aria-label="닫기" title="닫기 (Esc)">
          ✕
        </button>
      </header>

      <p className="info-description">
        태양에서 {lightYears.toFixed(2)}광년 떨어진 별입니다. 지금 보는 이 별의 빛은 약 {Math.round(lightYears * 10) / 10}년 전에 출발했습니다.
      </p>

      <div className="info-actions">
        <button type="button" onClick={() => goto(starKey)}>
          이 별로 이동
        </button>
        <button type="button" className={following ? 'is-active' : ''} onClick={() => setFollowId(following ? null : starKey)}>
          {following ? '따라가는 중' : '따라가기'}
        </button>
      </div>

      <section>
        <h3>기본 정보</h3>
        <dl>
          <Row label="태양까지">{`${lightYears.toFixed(2)}광년 (${formatKoreanNumber(star.distanceAU)} AU)`}</Row>
          <Row label="분광형">{star.spect ? `${star.spect} — ${spectralClassName(star.spect)}` : null}</Row>
          <Row label="밝기 (태양 = 1)">{star.lum ? (star.lum < 0.01 ? star.lum.toExponential(1) : star.lum.toPrecision(3)) : null}</Row>
          <Row label="지구에서 본 등급">{star.mag === null ? null : magnitudeText(star.mag)}</Row>
          <Row label="절대 등급">{`${magnitudeText(star.absmag)} (태양 ${SUN_ABSOLUTE_MAGNITUDE}등급)`}</Row>
          <Row label="은하 좌표">{`은경 ${galactic.l.toFixed(1)}° · 은위 ${galactic.b.toFixed(1)}°`}</Row>
          <Row label="다른 이름">{english.join(' · ') || null}</Row>
        </dl>
      </section>

      {system && (
        <section>
          <h3>행성계 · 행성 {system.planets.length}개</h3>
          <ul className="planet-list">
            {system.planets.map((planet) => {
              const zone = habitableZoneStatus(planet.aAU, system.habitableZone)
              return (
                <li key={planet.key}>
                  <button type="button" onClick={() => goto(planet.key)}>
                    <span className="body-dot" style={{ background: planetKind(planet.radiusEarth).color }} />
                    {planet.letter}
                    <small>
                      {planet.periodDays < 10 ? planet.periodDays.toFixed(2) : Math.round(planet.periodDays).toLocaleString()}일 ·{' '}
                      {planet.aAU.toPrecision(2)} AU{zone === 'inside' ? ' · 생명 가능 지대' : ''}
                    </small>
                  </button>
                </li>
              )
            })}
          </ul>
          {system.habitableZone && (
            <p className="info-note-muted">
              초록 띠는 생명 가능 지대({system.habitableZone.inner.toPrecision(2)}–{system.habitableZone.outer.toPrecision(2)} AU)입니다.
            </p>
          )}
        </section>
      )}

      <section>
        <h3>이 별에서 본 태양</h3>
        <dl>
          <Row label="밝기">{magnitudeText(sunMagnitude)}</Row>
          <Row label="방향">{`적경 ${Math.floor(sunFromStar.raHours)}시 ${Math.round((sunFromStar.raHours % 1) * 60)}분 · 적위 ${sunFromStar.decDeg.toFixed(1)}°`}</Row>
        </dl>
        <p className="info-note-muted">
          맨눈으로는 6등급보다 밝아야 보입니다. {sunMagnitude < 6 ? '이 별에서도 태양이 맨눈으로 보입니다.' : '이 별에서는 태양이 맨눈으로 보이지 않습니다.'}
        </p>
      </section>

      <details className="info-steps">
        <summary>어떻게 계산하나요?</summary>
        <p>
          HYG 항성 데이터베이스(히파르코스·예일·글리제 목록 통합)의 J2000 위치와 연주 시차로 구한 거리를 씁니다. 겉보기
          등급은 절대 등급 M과 거리 d(파섹)로 m = M + 5·log₁₀ d − 5 로 구하므로, 우주선을 타고 다가가면 별이 밝아집니다.
          별의 고유 운동(수십 년에 몇 초각)은 반영하지 않습니다.
        </p>
      </details>
    </aside>
  )
}
