import { useSimStore } from '../../store/useSimStore.js'
import AboutDialog from './AboutDialog.jsx'
import SiteDialog from '../ground/SiteDialog.jsx'
import HelpDialog from './HelpDialog.jsx'
import { useFirstVisitHelp } from './useFirstVisitHelp.js'

export default function Dialogs() {
  const dialog = useSimStore((state) => state.dialog)
  useFirstVisitHelp()
  if (dialog === 'help') return <HelpDialog />
  if (dialog === 'about') return <AboutDialog />
  if (dialog === 'site') return <SiteDialog />
  return null
}
