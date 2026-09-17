import { useMemo } from 'react'
import { RISE_SET_IDS, horizontalPosition, makeObserver } from '../../astro/observer.js'
import { dayReport, formatAzimuth, localDayStart } from '../ground/groundReport.js'

// 지표면 관측 중 정보 패널: 관측지에서 본 지금 고도·방위각과 그날 뜨고 지는 시각.
export default function ObserverRows({ id, site, jdUT }) {
  const observer = useMemo(() => makeObserver(site), [site])
  const dayKey = localDayStart(jdUT, site.timeZone)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 같은 날이면 출몰 시각이 같다
  const report = useMemo(() => dayReport(site, jdUT), [site, dayKey])
  const { altitude, azimuth } = horizontalPosition(id, jdUT, observer)
  const entry = id === 'sun' ? report.sun : id === 'moon' ? report.moon : report.planets.find((p) => p.id === id)

  return (
    <section>
      <h3>{site.name}에서 보면</h3>
      <dl>
        <dt>고도</dt>
        <dd>{`${altitude.toFixed(1)}°${altitude < 0 ? ' (지평선 아래)' : ''}`}</dd>
        <dt>방위각</dt>
        <dd>{formatAzimuth(azimuth)}</dd>
        {RISE_SET_IDS.includes(id) && entry && (
          <>
            <dt>뜨는 시각</dt>
            <dd>{entry.polar === 'up' ? '하루 종일 떠 있음' : entry.polar === 'down' ? '뜨지 않음' : (entry.rise ?? '—')}</dd>
            <dt>남중</dt>
            <dd>{entry.transit ? `${entry.transit} (고도 ${entry.transitAltitude.toFixed(1)}°)` : '—'}</dd>
            <dt>지는 시각</dt>
            <dd>{entry.polar ? '—' : (entry.set ?? '—')}</dd>
          </>
        )}
      </dl>
    </section>
  )
}
