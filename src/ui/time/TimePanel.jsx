import { useCallback, useEffect, useState } from 'react'
import DateTimeDialog from './DateTimeDialog.jsx'
import DateTimeReadout from './DateTimeReadout.jsx'
import JogShuttle from './JogShuttle.jsx'
import PlaybackButtons from './PlaybackButtons.jsx'
import RealtimeLockButton from './RealtimeLockButton.jsx'
import { useTimeShortcuts } from './useTimeShortcuts.js'

const STORAGE_KEY = 'timePanelCollapsed'

const readCollapsed = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export default function TimePanel() {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [dialogOpen, setDialogOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0')
    } catch {
      // 저장이 막힌 환경(시크릿 모드 등)에서는 이번 세션에만 적용한다
    }
  }, [collapsed])

  const openDialog = useCallback(() => setDialogOpen(true), [])

  useTimeShortcuts({ onOpenDialog: openDialog })

  return (
    <>
      <div className={`time-panel ${collapsed ? 'is-collapsed' : ''}`}>
        <DateTimeReadout onOpenDialog={openDialog} />
        <div className="time-blocks">
          <PlaybackButtons />
          {!collapsed && (
            <>
              <JogShuttle />
              <RealtimeLockButton />
            </>
          )}
          <button
            type="button"
            className="time-block time-collapse"
            onClick={() => setCollapsed(!collapsed)}
            onPointerUp={(event) => event.currentTarget.blur()}
            title={collapsed ? '펼치기' : '접기'}
          >
            {collapsed ? '▲' : '✕'}
          </button>
        </div>
      </div>
      <DateTimeDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </>
  )
}
