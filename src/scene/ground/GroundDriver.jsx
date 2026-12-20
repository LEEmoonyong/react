import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { horizontalPosition, horizontalToScene, makeObserver, skyMatrix } from '../../astro/observer.js'
import { SKY_OBJECT_IDS, groundState, moonlight, setSkyRotation } from '../../sim/groundState.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'

// 지표면 관측 모드: 천구 회전과 해·달·행성의 고도·방위각을 프레임마다 계산한다 (천체 위치 계산 다음, 카메라 전).
export default function GroundDriver() {
  const site = useSimStore((state) => state.observerSite)
  const observer = useMemo(() => makeObserver(site), [site])

  useFrame(() => {
    const jdUT = simClock.jdUT
    setSkyRotation(skyMatrix(jdUT, observer))
    for (const id of SKY_OBJECT_IDS) {
      const target = groundState.horizontal.get(id)
      const { altitude, azimuth } = horizontalPosition(id, jdUT, observer)
      target.altitude = altitude
      target.azimuth = azimuth
    }
    const sun = groundState.horizontal.get('sun')
    groundState.sunAltitude = sun.altitude
    horizontalToScene(sun.altitude, sun.azimuth, groundState.sunDirection)
    const moon = groundState.horizontal.get('moon')
    horizontalToScene(moon.altitude, moon.azimuth, groundState.moonDirection)
    groundState.moonLight = moonlight(groundState.sunDirection, groundState.moonDirection)
  }, -1.5)

  return null
}
