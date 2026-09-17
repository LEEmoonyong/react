import { ORBITING_IDS } from '../data/bodies.js'
import { useSimStore } from '../store/useSimStore.js'
import SimulationDriver from './SimulationDriver.jsx'
import BodySphere from './bodies/BodySphere.jsx'
import CometTails from './bodies/CometTails.jsx'
import SunSphere from './bodies/SunSphere.jsx'
import OrbitPath from './orbits/OrbitPath.jsx'
import Overlays from './overlays/SightLineOverlay.jsx'

export default function SolarSystem() {
  const showOrbits = useSimStore((state) => state.showOrbits)

  return (
    <>
      <SimulationDriver />
      <SunSphere />
      {ORBITING_IDS.map((id) => (
        <BodySphere key={id} id={id} />
      ))}
      {showOrbits && ORBITING_IDS.map((id) => <OrbitPath key={id} id={id} />)}
      <CometTails />
      <Overlays />
    </>
  )
}
