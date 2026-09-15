import SolarSystemCanvas from './scene/SolarSystemCanvas.jsx'
import DevToolbar from './ui/DevToolbar.jsx'
import TimePanel from './ui/time/TimePanel.jsx'

export default function App() {
  return (
    <div className="app">
      <SolarSystemCanvas />
      <DevToolbar />
      <TimePanel />
    </div>
  )
}
