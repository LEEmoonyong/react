import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { formatClock } from '../time/formatDateTime.js'
import { formatDistanceAU, formatDurationSeconds, formatKoreanNumber } from './format.js'
import { spacecraftStats } from './spacecraftStats.js'

// 탐사선 정보: 지금 거리·속도·전파 도달 시간과 임무의 주요 사건. 사건을 누르면 그 시각으로 간다.

const STATUS = {
  before: '발사 전',
  flying: '비행 중 · 교신 중',
  silent: '비행 중 · 교신 끊김',
  after: '궤적 자료 기간이 끝남',
}

function Row({ label, children }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

export default function SpacecraftInfo({ id, jdUT }) {
  const timeZone = useSimStore((state) => state.timeZone)
  const stats = spacecraftStats(id, jdUT)
  const dateText = (jd) => {
    const c = formatClock(jd, timeZone)
    return `${c.yearText}. ${c.month}. ${c.day}.`
  }
  const launched = stats.status !== 'before'

  return (
    <>
      <section>
        <h3>지금</h3>
        <dl>
          <Row label="상태">{STATUS[stats.status]}</Row>
          {launched && (
            <>
              <Row label="태양까지">{formatDistanceAU(stats.sunDistanceAU)}</Row>
              <Row label="지구까지">{formatDistanceAU(stats.earthDistanceAU)}</Row>
              <Row label="전파 도달 시간">{`${formatDurationSeconds(stats.signalSeconds)} (편도)`}</Row>
              <Row label="속도(태양 기준)">
                {`${stats.speedKmS.toFixed(2)} km/s (시속 ${formatKoreanNumber(stats.speedKmS * 3600)} km)`}
              </Row>
            </>
          )}
          <Row label="발사일">{dateText(stats.launchJdUT)}</Row>
          {stats.signalEndedJdUT && <Row label="마지막 교신">{dateText(stats.signalEndedJdUT)}</Row>}
        </dl>
      </section>

      <section>
        <h3>주요 사건</h3>
        <ol className="mission-events">
          {stats.events.map((event) => (
            <li key={event.label} className={event.past ? 'is-past' : ''}>
              <button type="button" onClick={() => simClock.jumpTo(event.jdUT)} title="이 시각으로 이동">
                <time>{dateText(event.jdUT)}</time>
                <span>{event.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="info-note-muted">사건을 누르면 그 시각으로 이동합니다. 따라가기를 켜 두면 탐사선 곁에서 볼 수 있어요.</p>
      </section>

      <details className="info-steps">
        <summary>어떻게 계산하나요?</summary>
        <p>
          JPL Horizons가 실제 비행 기록과 궤도 결정으로 만든 탐사선 위치를 하루 간격(행성 근접 통과 무렵은 5분 간격)으로 받아,
          직선으로 이어도 오차가 가장 가까운 천체까지 거리의 0.1%(최소 300 km)를 넘지 않는 점만 남겼습니다. 화면에서는 그 점
          사이를 시간에 비례해 이어 위치를 구합니다.
        </p>
        <p>
          교육용 스케일에서는 행성을 실제보다 크게 그리므로, 행성 가까이 지나갈 때만 탐사선을 행성 구 바깥으로 옮겨
          보여 줍니다.
        </p>
      </details>
    </>
  )
}
