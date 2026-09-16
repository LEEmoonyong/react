import SolarSystemCanvas from './scene/SolarSystemCanvas.jsx'
import Credits from './ui/Credits.jsx'
import DevToolbar from './ui/DevToolbar.jsx'
import FlightHud from './ui/FlightHud.jsx'
import LoadingOverlay from './ui/LoadingOverlay.jsx'
import InfoPanel from './ui/info/InfoPanel.jsx'
import LabelLayer from './ui/labels/LabelLayer.jsx'
import TimePanel from './ui/time/TimePanel.jsx'

export default function App() {
  return (
    <div className="app">
      <SolarSystemCanvas />
      <LabelLayer />
      <DevToolbar />
      <InfoPanel />
      <FlightHud />
      <TimePanel />
      <LoadingOverlay />
      <Credits />
    </div>
  )
}
