import { useEffect, useRef } from 'react'

// 가운데 뜨는 창. 바깥을 누르거나 Esc를 누르면 닫힌다.
export default function Dialog({ title, onClose, className = '', children }) {
  const panel = useRef(null)

  useEffect(() => {
    panel.current?.focus()
  }, [])

  return (
    <div className="dialog-backdrop" onPointerDown={onClose}>
      <div
        ref={panel}
        className={`dialog ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onClose()
          }
        }}
      >
        <header className="dialog-header">
          <h2>{title}</h2>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="닫기" title="닫기 (Esc)">
            ✕
          </button>
        </header>
        <div className="dialog-body">{children}</div>
      </div>
    </div>
  )
}
