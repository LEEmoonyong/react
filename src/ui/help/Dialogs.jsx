import { lazy, Suspense } from 'react'
import { useSimStore } from '../../store/useSimStore.js'
import AboutDialog from './AboutDialog.jsx'
import EventsDialog from '../events/EventsDialog.jsx'
import SiteDialog from '../ground/SiteDialog.jsx'
import HelpDialog from './HelpDialog.jsx'

// 실험실은 처음 열 때 불러온다
const LabDialog = lazy(() => import('../lab/LabDialog.jsx'))

export default function Dialogs() {
  const dialog = useSimStore((state) => state.dialog)
  if (dialog === 'help') return <HelpDialog />
  if (dialog === 'about') return <AboutDialog />
  if (dialog === 'site') return <SiteDialog />
  if (dialog === 'events') return <EventsDialog />
  if (dialog === 'lab') {
    return (
      <Suspense fallback={null}>
        <LabDialog />
      </Suspense>
    )
  }
  return null
}
