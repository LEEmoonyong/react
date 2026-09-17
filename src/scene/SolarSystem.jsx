import { HELIO_IDS, MOON_IDS, SPACECRAFT_BODY_IDS } from '../data/bodies.js'
import { useSimStore } from '../store/useSimStore.js'
import SimulationDriver from './SimulationDriver.jsx'
import BodySphere from './bodies/BodySphere.jsx'
import CometTails from './bodies/CometTails.jsx'
import SpacecraftBody from './bodies/SpacecraftBody.jsx'
import SunSphere from './bodies/SunSphere.jsx'
import OrbitPath from './orbits/OrbitPath.jsx'
import Overlays from './overlays/SightLineOverlay.jsx'
import Heliosphere from './space/Heliosphere.jsx'
import SpacecraftPaths from './space/SpacecraftPaths.jsx'

const NATURAL_IDS = [...HELIO_IDS, ...MOON_IDS]

export default function SolarSystem() {
  const showOrbits = useSimStore((state) => state.showOrbits)
  const showSpacecraftPaths = useSimStore((state) => state.showSpacecraftPaths)
  const showHeliosphere = useSimStore((state) => state.showHeliosphere)

  return (
    <>
      <SimulationDriver />
      <SunSphere />
      {NATURAL_IDS.map((id) => (
        <BodySphere key={id} id={id} />
      ))}
      {SPACECRAFT_BODY_IDS.map((id) => (
        <SpacecraftBody key={id} id={id} />
      ))}
      {showOrbits && NATURAL_IDS.map((id) => <OrbitPath key={id} id={id} />)}
      {showSpacecraftPaths && <SpacecraftPaths />}
      {showHeliosphere && <Heliosphere />}
      <CometTails />
      <Overlays />
    </>
  )
}
