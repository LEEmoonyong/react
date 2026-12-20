import { useCallback, useState } from 'react'
import SolarSystemCanvas from './scene/SolarSystemCanvas.jsx'
import './ui/ui.css'
import Credits from './ui/Credits.jsx'
import FlightHud from './ui/FlightHud.jsx'
import TouchFlightControls from './ui/flight/TouchFlightControls.jsx'
import LoadingOverlay from './ui/LoadingOverlay.jsx'
import GroundHud from './ui/ground/GroundHud.jsx'
import Dialogs from './ui/help/Dialogs.jsx'
import InfoPanel from './ui/info/InfoPanel.jsx'
import Intro from './ui/intro/Intro.jsx'
import MissionHud from './ui/lab/MissionHud.jsx'
import LabelLayer from './ui/labels/LabelLayer.jsx'
import BodyList from './ui/layout/BodyList.jsx'
import TopBar from './ui/layout/TopBar.jsx'
import ViewToggles from './ui/layout/ViewToggles.jsx'
import TimePanel from './ui/time/TimePanel.jsx'
import TourPanel from './ui/tour/TourPanel.jsx'
import { useSimStore } from './store/useSimStore.js'
import { useViewShortcuts } from './ui/useViewShortcuts.js'

export default function App() {
  useViewShortcuts()
  const [introOpen, setIntroOpen] = useState(true)
  const closeIntro = useCallback(() => setIntroOpen(false), [])
  const ground = useSimStore((state) => state.cameraMode === 'ground')
  const touchFlight = useSimStore((state) => state.cameraMode === 'fly' && state.showTouchControls)

  return (
    <>
      <div className={`app ${touchFlight ? 'touch-flying' : ''} ${ground ? 'on-ground' : ''}`} inert={introOpen}>
        <SolarSystemCanvas />
        {!ground && <LabelLayer />}
        <TopBar />
        <BodyList />
        <TourPanel />
        <InfoPanel />
        <FlightHud />
        {touchFlight && <TouchFlightControls />}
        {ground && <GroundHud />}
        <MissionHud />
        <TimePanel />
        <ViewToggles />
        {!introOpen && <LoadingOverlay />}
        <Credits />
        <Dialogs />
      </div>
      {introOpen && <Intro onDone={closeIntro} />}
    </>
  )
}
