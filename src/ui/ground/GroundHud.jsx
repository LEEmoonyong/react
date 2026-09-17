import { useEffect, useMemo, useState } from 'react'
import { horizontalPosition, makeObserver } from '../../astro/observer.js'
import { groundView } from '../../sim/groundState.js'
import { useSimStore } from '../../store/useSimStore.js'
import { blurOnPointerUp } from '../common/blurOnPointerUp.js'
import { useClock } from '../time/useClock.js'
import { dayReport, formatAzimuth, localDayStart, visiblePlanets } from './groundReport.js'

// 지표면 관측 안내판: 관측지, 지금 시선, 해·달 출몰, 떠 있는 행성. 항목을 누르면 그쪽 하늘을 본다.

function useGroundView() {
  const [view, setView] = useState({ ...groundView })
  useEffect(() => {
    const id = setInterval(() => setView({ ...groundView }), 150)
    return () => clearInterval(id)
  }, [])
  return view
}

const riseSetText = (entry, riseWord, setWord) => {
  if (entry.polar === 'up') return '하루 종일 떠 있음'
  if (entry.polar === 'down') return '하루 종일 지평선 아래'
  return [entry.rise && `${riseWord} ${entry.rise}`, entry.transit && `남중 ${entry.transit}`, entry.set && `${setWord} ${entry.set}`]
    .filter(Boolean)
    .join(' · ')
}

export default function GroundHud() {
  const site = useSimStore((state) => state.observerSite)
  const { openDialog, lookAtSky, select, setCameraMode } = useSimStore.getState()
  const { jdUT } = useClock()
  const view = useGroundView()
  // 좁은 화면에서는 하늘을 가리지 않게 접힌 채로 시작한다
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 900)
  const dayKey = localDayStart(jdUT, site.timeZone)
  // 출몰 계산은 무거우므로 관측지나 현지 날짜가 바뀔 때만 한다
  // eslint-disable-next-line react-hooks/exhaustive-deps -- dayKey가 같으면 같은 날이다
  const report = useMemo(() => dayReport(site, jdUT), [site, dayKey])
  const observer = useMemo(() => makeObserver(site), [site])
  const planets = visiblePlanets(site, jdUT)
  const sun = horizontalPosition('sun', jdUT, observer)
  const moon = horizontalPosition('moon', jdUT, observer)

  const look = (id, position) => {
    lookAtSky(position.azimuth, position.altitude)
    select(id)
  }

  const latitude = `${Math.abs(site.latitude).toFixed(2)}°${site.latitude >= 0 ? 'N' : 'S'}`
  const longitude = `${Math.abs(site.longitude).toFixed(2)}°${site.longitude >= 0 ? 'E' : 'W'}`

  return (
    <aside className={`ground-hud ${collapsed ? 'is-collapsed' : ''}`} aria-label="지표면 관측">
      <header>
        <div>
          <strong>{site.name}</strong>에서 본 하늘
          <small>
            {latitude}, {longitude}
          </small>
        </div>
        <button type="button" onClick={() => openDialog('site')} onPointerUp={blurOnPointerUp}>
          위치 바꾸기
        </button>
        <button type="button" onClick={() => setCameraMode('orbit')} onPointerUp={blurOnPointerUp} title="태양계 보기로 돌아가기 (V)">
          끝내기
        </button>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          onPointerUp={blurOnPointerUp}
          aria-expanded={!collapsed}
          title={collapsed ? '펼치기' : '접기'}
        >
          {collapsed ? '▾' : '▴'}
        </button>
      </header>

      <p className="ground-view">
        시선 {formatAzimuth(view.azimuth)} · 고도 {Math.round(view.altitude)}° · 시야 {Math.round(view.fov)}°
      </p>

      <dl>
        <dt>
          <button type="button" onClick={() => look('sun', sun)} title="해 쪽을 보기">
            해
          </button>
        </dt>
        <dd>
          {riseSetText(report.sun, '일출', '일몰')}
          <small>
            지금 고도 {sun.altitude.toFixed(1)}° · 시민박명 {report.sun.civilMorning ?? '—'} / {report.sun.civilEvening ?? '—'}
          </small>
        </dd>
        <dt>
          <button type="button" onClick={() => look('moon', moon)} title="달 쪽을 보기">
            달
          </button>
        </dt>
        <dd>
          {riseSetText(report.moon, '월출', '월몰')}
          <small>
            {report.moon.phaseName} · {Math.round(report.moon.illuminated * 100)}% 밝음 · 지금 고도 {moon.altitude.toFixed(1)}°
          </small>
        </dd>
      </dl>

      <div className="ground-planets">
        <span>지금 떠 있는 행성</span>
        {planets.length === 0 && <em>없음</em>}
        {planets.map((planet) => (
          <button key={planet.id} type="button" onClick={() => look(planet.id, planet)} onPointerUp={blurOnPointerUp}>
            {planet.name} <small>{formatAzimuth(planet.azimuth)} · {Math.round(planet.altitude)}°</small>
          </button>
        ))}
      </div>

      <p className="ground-help">끌어서 둘러보기 · 휠: 확대·축소 · 방향키/WASD: 돌리기 · 천체를 누르면 정보</p>
    </aside>
  )
}
