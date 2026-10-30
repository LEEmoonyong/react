import { useEffect, useMemo, useState } from 'react'
import { astronomicalEvents } from '../../astro/events.js'
import { makeObserver } from '../../astro/observer.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import Dialog from '../common/Dialog.jsx'
import { formatClock } from '../time/formatDateTime.js'
import { EVENT_GROUPS, eventText, groupOf, visibilityText } from './eventText.js'
import { showEvent } from './showEvent.js'

// 천문 현상 달력: 앞으로 1년(더 보기로 늘림) 동안의 일식·월식, 행성의 충과 최대 이각, 달과 행성의 근접.
// 한 건을 누르면 그 시각으로 시간을 옮기고, 관측지 하늘에 떠 있으면 지표면 관측 모드로 그쪽을 본다.

export default function EventsDialog() {
  const site = useSimStore((state) => state.observerSite)
  const timeZone = useSimStore((state) => state.timeZone)
  const { closeDialog, openDialog } = useSimStore.getState()
  const [months, setMonths] = useState(12)
  const [groups, setGroups] = useState(() => EVENT_GROUPS.map((group) => group.id))
  const [onlyVisible, setOnlyVisible] = useState(false)
  const [result, setResult] = useState(null)
  const startJdUT = useMemo(() => simClock.jdUT, [])
  const key = `${startJdUT}|${months}|${site.id}`

  // 찾는 데 0.1초 남짓 걸리므로 창을 먼저 그린 뒤 계산한다
  useEffect(() => {
    const timer = setTimeout(() => {
      setResult({ key, list: astronomicalEvents(startJdUT, months, { observer: makeObserver(site) }) })
    }, 0)
    return () => clearTimeout(timer)
  }, [key, startJdUT, months, site])

  const events = result?.key === key ? result.list : null

  const shown = (events ?? []).filter(
    (event) => groups.includes(groupOf(event)) && (!onlyVisible || event.visible !== false),
  )

  const toggleGroup = (id) => setGroups((current) => (current.includes(id) ? current.filter((g) => g !== id) : [...current, id]))

  return (
    <Dialog title="천문 현상 달력" onClose={closeDialog} className="events-dialog">
      <p className="events-intro">
        지금 시각부터 {months / 12}년 동안 일어나는 현상입니다. 보이는지 여부는 관측지{' '}
        <button type="button" className="events-site" onClick={() => openDialog('site')}>
          {site.name}
        </button>{' '}
        기준입니다. 한 건을 누르면 그 시각으로 가서 하늘에서 찾아 줍니다.
      </p>

      <div className="events-filters">
        {EVENT_GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            role="switch"
            aria-checked={groups.includes(group.id)}
            className={`toggle ${groups.includes(group.id) ? 'is-on' : ''}`}
            onClick={() => toggleGroup(group.id)}
          >
            <span className="toggle-light" aria-hidden="true" />
            <span className="toggle-label">{group.name}</span>
          </button>
        ))}
        <button
          type="button"
          role="switch"
          aria-checked={onlyVisible}
          className={`toggle ${onlyVisible ? 'is-on' : ''}`}
          onClick={() => setOnlyVisible(!onlyVisible)}
        >
          <span className="toggle-light" aria-hidden="true" />
          <span className="toggle-label">관측지에서 보이는 것만</span>
        </button>
      </div>

      {!events && <p className="events-empty">현상을 찾는 중입니다…</p>}
      {events && shown.length === 0 && <p className="events-empty">고른 조건에 맞는 현상이 없습니다.</p>}

      <ul className="events-list">
        {shown.map((event) => {
          const { title, detail } = eventText(event)
          const clock = formatClock(event.jdUT, timeZone)
          const visibility = visibilityText(event, site.name)
          return (
            <li key={event.id}>
              <button type="button" className={`events-row ${event.visible ? 'is-visible' : ''}`} onClick={() => showEvent(event, site)}>
                <time>
                  {clock.year}년 {clock.month}월 {clock.day}일
                  <small>{clock.timeText}</small>
                </time>
                <span className="events-title">{title}</span>
                <span className="events-detail">{detail}</span>
                {visibility && <span className={`events-visibility ${event.visible ? 'is-visible' : ''}`}>{visibility}</span>}
              </button>
            </li>
          )
        })}
      </ul>

      {events && (
        <div className="events-more">
          <button type="button" onClick={() => setMonths(months + 12)}>
            1년 더 찾기
          </button>
          <span className="info-note-muted">일식·월식은 astronomy-engine의 검색으로, 시각은 관측지 시간대로 보여 줍니다.</span>
        </div>
      )}
    </Dialog>
  )
}
