import { Constellation } from 'astronomy-engine'
import {
  GALAXY_RADIUS_KPC,
  KPC_LY,
  SGR_A_STAR_MASS_SOLAR,
  SUN_CIRCULAR_SPEED_KMS,
  SUN_GALACTOCENTRIC_KPC,
  SUN_HEIGHT_KPC,
  galacticCenterEclipticAU,
  galacticYearYears,
} from '../../astro/galaxy.js'
import { raDecOf } from '../../astro/stars.js'
import constellationData from '../../data/sky/constellations.json'
import { GALAXY_KEY } from '../../sim/galaxyScene.js'
import { useSimStore } from '../../store/useSimStore.js'
import { formatKoreanNumber } from './format.js'

// 우리 은하 정보: 크기, 태양의 자리와 공전, 중심 블랙홀, 지구에서 본 은하 중심 방향.

const CONSTELLATION_KO = Object.fromEntries(constellationData.map((c) => [c.abbr, c.ko]))

function Row({ label, children }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

const lightYears = (kpc) => `${formatKoreanNumber(Math.round((kpc * KPC_LY) / 100) * 100)}광년`

export default function GalaxyInfoPanel() {
  const followId = useSimStore((state) => state.followId)
  const { goto, setFollowId, clearSelection } = useSimStore.getState()
  const following = followId === GALAXY_KEY

  const center = raDecOf(galacticCenterEclipticAU())
  const constellation = Constellation(center.raHours, center.decDeg)
  const galacticYearMyr = galacticYearYears() / 1e6
  const orbitsSoFar = 4.57e9 / galacticYearYears()

  return (
    <aside className="info-panel" aria-label="우리 은하 정보">
      <header>
        <div>
          <h2>우리 은하</h2>
          <span className="info-kind">막대 나선 은하 · 중심: 궁수자리 A*</span>
        </div>
        <button type="button" className="info-close" onClick={clearSelection} aria-label="닫기" title="닫기 (Esc)">
          ✕
        </button>
      </header>

      <p className="info-description">
        태양이 속한 은하입니다. 수천억 개의 별이 납작한 원반을 이루고, 가운데에는 막대 모양 별 무리와 거대 블랙홀이
        있습니다. 밤하늘의 은하수는 이 원반을 안에서 옆으로 본 모습입니다.
      </p>

      <div className="info-actions">
        <button type="button" onClick={() => goto(GALAXY_KEY)}>
          은하 전체 보기
        </button>
        <button type="button" className={following ? 'is-active' : ''} onClick={() => setFollowId(following ? null : GALAXY_KEY)}>
          {following ? '따라가는 중' : '따라가기'}
        </button>
      </div>

      <section>
        <h3>기본 정보</h3>
        <dl>
          <Row label="별 원반 지름">{`약 ${Math.round((GALAXY_RADIUS_KPC * 2 * KPC_LY) / 10_000)}만 광년`}</Row>
          <Row label="별의 수">약 1,000억–4,000억 개</Row>
          <Row label="중심 블랙홀">{`궁수자리 A* (태양 질량의 약 ${Math.round(SGR_A_STAR_MASS_SOLAR / 10_000)}만 배)`}</Row>
        </dl>
      </section>

      <section>
        <h3>태양의 자리</h3>
        <dl>
          <Row label="은하 중심까지">{`${lightYears(SUN_GALACTOCENTRIC_KPC)} (${SUN_GALACTOCENTRIC_KPC} kpc)`}</Row>
          <Row label="은하면 위 높이">{`약 ${Math.round(SUN_HEIGHT_KPC * KPC_LY)}광년`}</Row>
          <Row label="있는 곳">오리온 팔 (궁수-용골 팔과 페르세우스 팔 사이)</Row>
          <Row label="공전 속도">{`${SUN_CIRCULAR_SPEED_KMS} km/s`}</Row>
          <Row label="은하년 (한 바퀴)">{`약 ${formatKoreanNumber(Math.round(galacticYearMyr) * 1e6)} 년`}</Row>
          <Row label="태어난 뒤 돈 횟수">{`약 ${Math.round(orbitsSoFar)}바퀴 (46억 년)`}</Row>
        </dl>
      </section>

      <section>
        <h3>지구에서 본 은하 중심</h3>
        <dl>
          <Row label="방향">{`적경 ${Math.floor(center.raHours)}시 ${Math.round((center.raHours % 1) * 60)}분 · 적위 ${center.decDeg.toFixed(1)}°`}</Row>
          <Row label="별자리">{CONSTELLATION_KO[constellation.symbol] ?? constellation.name}</Row>
        </dl>
        <p className="info-note-muted">
          여름철 남쪽 하늘의 궁수자리 쪽 은하수가 가장 두껍고 밝은 까닭입니다. 가운데는 먼지에 가려 눈으로는 보이지
          않습니다.
        </p>
      </section>

      <details className="info-steps">
        <summary>이 모형은 어떻게 만들었나요?</summary>
        <p>
          태양–은하 중심 거리·태양의 높이·공전 속도는 메이저 시차 측정(Reid 외 2019)과 Bennett·Bovy(2019) 값을 씁니다.
          나선팔은 기울기 12.5°의 로그 나선 네 개로, 태양에서 본 팔의 접선 방향(방패자리 약 30°, 궁수자리 약 49°,
          노르마 약 327°, 남십자 약 313°)이 전파 관측과 몇 도 안에서 맞도록 놓았습니다. 막대는 27° 기울어져 있습니다.
          은하 반대편은 먼지에 가려 관측이 어려워 대칭을 가정한 개략도이고, 점 하나는 별 수백만 개가 모인 구름입니다.
        </p>
      </details>
    </aside>
  )
}
