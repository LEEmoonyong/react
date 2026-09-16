import { useEffect, useRef } from 'react'
import { BODIES, BODY_IDS } from '../../data/bodies.js'
import { gotoNow, selectSoon } from '../../scene/bodies/bodyPointer.js'
import { labelElements } from '../../scene/labels/labelRegistry.js'
import { useSimStore } from '../../store/useSimStore.js'

// 천체 이름표와 점 마커 (DOM). 위치는 캔버스 안의 LabelProjector가 프레임마다 쓴다.
// 한 번 클릭하면 선택(정보 패널), 두 번 클릭하면 그 천체로 날아간다.

function BodyLabel({ id, selected, hovered }) {
  const ref = useRef(null)
  const body = BODIES[id]

  useEffect(() => {
    labelElements.set(id, ref.current)
    return () => labelElements.delete(id)
  }, [id])

  const { setHovered } = useSimStore.getState()
  const classes = ['body-label', `kind-${body.kind}`, selected && 'is-selected', hovered && 'is-hovered']

  return (
    <button
      ref={ref}
      type="button"
      className={classes.filter(Boolean).join(' ')}
      data-marker="1"
      onClick={() => selectSoon(id)}
      onDoubleClick={() => gotoNow(id)}
      onPointerEnter={() => setHovered(id)}
      onPointerLeave={() => setHovered(null)}
      onPointerUp={(event) => event.currentTarget.blur()}
      title={`${body.name} — 클릭: 정보, 더블클릭: 이동`}
    >
      <span className="body-label-dot" style={{ background: body.color }} />
      <span className="body-label-name">{body.name}</span>
    </button>
  )
}

export default function LabelLayer() {
  const selectedId = useSimStore((state) => state.selectedId)
  const hoveredId = useSimStore((state) => state.hoveredId)

  return (
    <div className="label-layer">
      {BODY_IDS.map((id) => (
        <BodyLabel key={id} id={id} selected={id === selectedId} hovered={id === hoveredId} />
      ))}
    </div>
  )
}
