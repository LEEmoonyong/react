import { useSimStore } from '../../store/useSimStore.js'
import AboutDialog from './AboutDialog.jsx'
import EventsDialog from '../events/EventsDialog.jsx'
import SiteDialog from '../ground/SiteDialog.jsx'
import HelpDialog from './HelpDialog.jsx'

export default function Dialogs() {
  const dialog = useSimStore((state) => state.dialog)
  if (dialog === 'help') return <HelpDialog />
  if (dialog === 'about') return <AboutDialog />
  if (dialog === 'site') return <SiteDialog />
  if (dialog === 'events') return <EventsDialog />
  return null
}
