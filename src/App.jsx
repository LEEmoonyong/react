import SolarSystemCanvas from './scene/SolarSystemCanvas.jsx'
import Credits from './ui/Credits.jsx'
import DevToolbar from './ui/DevToolbar.jsx'
import LoadingOverlay from './ui/LoadingOverlay.jsx'
import TimePanel from './ui/time/TimePanel.jsx'

export default function App() {
  return (
    <div className="app">
      <SolarSystemCanvas />
      <DevToolbar />
      <TimePanel />
      <LoadingOverlay />
      <Credits />
    </div>
  )
}
