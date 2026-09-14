import { useMemo } from 'react'
import { heliocentricPosition } from '../astro/ephemeris.js'
import { jdFromDate, utToTT } from '../astro/time.js'
import { ORBITING_IDS } from '../data/bodies.js'
import { toScene } from '../sim/scale.js'
import { useSimStore } from '../store/useSimStore.js'
import BodySphere from './bodies/BodySphere.jsx'
import OrbitPath from './orbits/OrbitPath.jsx'

export default function SolarSystem() {
  const scaleMode = useSimStore((state) => state.scaleMode)
  const showOrbits = useSimStore((state) => state.showOrbits)

  // 3단계에서 시간 시스템으로 바뀐다. 지금은 화면을 연 순간의 시각으로 고정한다.
  const jdTT = useMemo(() => utToTT(jdFromDate(new Date())), [])

  const positions = useMemo(
    () =>
      Object.fromEntries(
        ORBITING_IDS.map((id) => {
          const p = toScene(heliocentricPosition(id, jdTT), scaleMode)
          return [id, [p.x, p.y, p.z]]
        }),
      ),
    [jdTT, scaleMode],
  )

  return (
    <>
      <BodySphere id="sun" position={[0, 0, 0]} />
      {ORBITING_IDS.map((id) => (
        <BodySphere key={id} id={id} position={positions[id]} />
      ))}
      {showOrbits && ORBITING_IDS.map((id) => <OrbitPath key={id} id={id} jdTT={jdTT} />)}
    </>
  )
}
