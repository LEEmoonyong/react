import { useState } from 'react'
import { OBSERVER_SITES } from '../../data/observerSites.js'
import { useSimStore } from '../../store/useSimStore.js'
import Dialog from '../common/Dialog.jsx'

// 관측지 고르기: 주요 도시·천문대·극점, 또는 위도·경도를 직접 넣는다.
export default function SiteDialog() {
  const current = useSimStore((state) => state.observerSite)
  const timeZone = useSimStore((state) => state.timeZone)
  const { setObserverSite, closeDialog } = useSimStore.getState()
  const [latitude, setLatitude] = useState(String(current.latitude))
  const [longitude, setLongitude] = useState(String(current.longitude))

  const choose = (site) => {
    setObserverSite(site)
    closeDialog()
  }

  const lat = Number(latitude)
  const lon = Number(longitude)
  const valid = latitude !== '' && longitude !== '' && Math.abs(lat) <= 90 && Math.abs(lon) <= 180

  return (
    <Dialog title="관측 위치" onClose={closeDialog} className="site-dialog">
      <div className="site-list">
        {OBSERVER_SITES.map((site) => (
          <button key={site.id} type="button" className={site.id === current.id ? 'is-active' : ''} onClick={() => choose(site)}>
            {site.name}
          </button>
        ))}
      </div>

      <h3>위도·경도 직접 입력</h3>
      <form
        className="site-custom"
        onSubmit={(event) => {
          event.preventDefault()
          if (!valid) return
          choose({ id: 'custom', name: `북위 ${lat}°, 동경 ${lon}°`, latitude: lat, longitude: lon, height: 0, timeZone })
        }}
      >
        <label>
          위도 (남위는 −)
          <input type="number" step="0.0001" min="-90" max="90" value={latitude} onChange={(e) => setLatitude(e.target.value)} />
        </label>
        <label>
          경도 (서경은 −)
          <input type="number" step="0.0001" min="-180" max="180" value={longitude} onChange={(e) => setLongitude(e.target.value)} />
        </label>
        <button type="submit" className="is-primary" disabled={!valid}>
          이 위치에서 보기
        </button>
      </form>
      <p className="help-footer">직접 넣은 위치의 시각은 지금 쓰고 있는 시간대({timeZone})로 표시합니다.</p>
    </Dialog>
  )
}
