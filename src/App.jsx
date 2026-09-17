import SolarSystemCanvas from './scene/SolarSystemCanvas.jsx'
import './ui/ui.css'
import Credits from './ui/Credits.jsx'
import FlightHud from './ui/FlightHud.jsx'
import LoadingOverlay from './ui/LoadingOverlay.jsx'
import Dialogs from './ui/help/Dialogs.jsx'
import InfoPanel from './ui/info/InfoPanel.jsx'
import LabelLayer from './ui/labels/LabelLayer.jsx'
import BodyList from './ui/layout/BodyList.jsx'
import TopBar from './ui/layout/TopBar.jsx'
import ViewToggles from './ui/layout/ViewToggles.jsx'
import TimePanel from './ui/time/TimePanel.jsx'
import TourPanel from './ui/tour/TourPanel.jsx'
import { useViewShortcuts } from './ui/useViewShortcuts.js'

export default function App() {
  useViewShortcuts()

  return (
    <div className="app">
      <SolarSystemCanvas />
      <LabelLayer />
      <TopBar />
      <BodyList />
      <TourPanel />
      <InfoPanel />
      <FlightHud />
      <TimePanel />
      <ViewToggles />
      <LoadingOverlay />
      <Credits />
      <Dialogs />
    </div>
  )
}
