import SolarSystemCanvas from './scene/SolarSystemCanvas.jsx'
import './ui/ui.css'
import Credits from './ui/Credits.jsx'
import FlightHud from './ui/FlightHud.jsx'
import TouchFlightControls from './ui/flight/TouchFlightControls.jsx'
import LoadingOverlay from './ui/LoadingOverlay.jsx'
import GroundHud from './ui/ground/GroundHud.jsx'
import Dialogs from './ui/help/Dialogs.jsx'
import InfoPanel from './ui/info/InfoPanel.jsx'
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
  const ground = useSimStore((state) => state.cameraMode === 'ground')
  const touchFlight = useSimStore((state) => state.cameraMode === 'fly' && state.showTouchControls)

  return (
    <div className={`app ${touchFlight ? 'touch-flying' : ''}`}>
      <SolarSystemCanvas />
      {!ground && <LabelLayer />}
      <TopBar />
      <BodyList />
      <TourPanel />
      <InfoPanel />
      <FlightHud />
      {touchFlight && <TouchFlightControls />}
      {ground && <GroundHud />}
      <TimePanel />
      <ViewToggles />
      <LoadingOverlay />
      <Credits />
      <Dialogs />
    </div>
  )
}
