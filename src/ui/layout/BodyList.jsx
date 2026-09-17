import { BODIES, BODY_IDS } from '../../data/bodies.js'
import { LIGHT_YEAR_AU } from '../../astro/stars.js'
import { useNearbyStars } from '../../sim/nearbyStars.js'
import { useSimStore } from '../../store/useSimStore.js'
import { blurOnPointerUp } from '../common/blurOnPointerUp.js'
import { GALAXY_KEY } from '../../sim/galaxyScene.js'
import { focusBody } from '../focusBody.js'

// 왼쪽 천체 목록. 행성 아래에 위성을 들여 쓴다. 누르면 그 천체로 날아간다.

const GROUPS = [
  { title: '항성', kinds: ['star'] },
  { title: '행성', kinds: ['planet'] },
  { title: '왜소행성', kinds: ['dwarf'] },
  { title: '소행성·혜성', kinds: ['asteroid', 'comet', 'interstellar'] },
  { title: '탐사선', kinds: ['spacecraft'] },
]

const childrenOf = (id) => BODY_IDS.filter((child) => BODIES[child].parent === id)

function Row({ id, depth = 0 }) {
  const selected = useSimStore((state) => state.selectedId === id)
  const hovered = useSimStore((state) => state.hoveredId === id)
  const { setHovered, setSidebarOpen } = useSimStore.getState()
  const body = BODIES[id]
  const children = childrenOf(id)

  return (
    <li>
      <button
        type="button"
        className={`body-row ${selected ? 'is-selected' : ''} ${hovered ? 'is-hovered' : ''}`}
        style={{ paddingLeft: 10 + depth * 16 }}
        onClick={() => {
          focusBody(id)
          // 좁은 화면에서는 목록이 정보 패널을 가리므로 고르면 닫는다
          if (window.matchMedia('(max-width: 900px)').matches) setSidebarOpen(false)
        }}
        onPointerEnter={() => setHovered(id)}
        onPointerLeave={() => setHovered(null)}
        onPointerUp={blurOnPointerUp}
        title={`${body.name}(으)로 이동`}
      >
        <span className="body-dot" style={{ background: body.color }} />
        {body.name}
      </button>
      {children.length > 0 && (
        <ul>
          {children.map((child) => (
            <Row key={child} id={child} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  )
}

/** 가까운 별 (이름이 있는 별 중 가까운 순) */
function StarRows() {
  const { stars } = useNearbyStars()
  const selectedId = useSimStore((state) => state.selectedId)
  if (!stars) return null
  const nearest = stars.filter((star) => star.proper).slice(0, 12)
  return (
    <section>
      <h3>가까운 별</h3>
      <ul>
        {nearest.map((star) => (
          <li key={star.key}>
            <button
              type="button"
              className={`body-row ${selectedId === star.key ? 'is-selected' : ''}`}
              onClick={() => {
                focusBody(star.key)
                if (window.matchMedia('(max-width: 900px)').matches) useSimStore.getState().setSidebarOpen(false)
              }}
              onPointerUp={blurOnPointerUp}
              title={`${star.name}(으)로 이동`}
            >
              <span className="body-dot" style={{ background: '#ffe7b0' }} />
              {star.name}
              <small className="body-row-note">{(star.distanceAU / LIGHT_YEAR_AU).toFixed(1)}광년</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

// 목록에 늘 넣는 유명한 행성계 (가까운 순 목록 뒤에 붙인다)
const FEATURED_SYSTEMS = ['trappist-1', '51-peg']
const NEAREST_SYSTEMS = 8

/** 외계행성계: 가까운 순 몇 개와 유명한 행성계. 누르면 행성계 전체가 보이게 주인 별로 날아간다 */
function ExoplanetRows() {
  const { systems, byKey } = useNearbyStars()
  const selectedId = useSimStore((state) => state.selectedId)
  if (!systems.length) return null
  const shown = systems.slice(0, NEAREST_SYSTEMS)
  for (const id of FEATURED_SYSTEMS) {
    const system = systems.find((s) => s.id === id)
    if (system && !shown.includes(system)) shown.push(system)
  }
  return (
    <section>
      <h3>외계행성계</h3>
      <ul>
        {shown.map((system) => {
          const star = byKey.get(system.starKey)
          return (
            <li key={system.id}>
              <button
                type="button"
                className={`body-row ${selectedId === system.starKey ? 'is-selected' : ''}`}
                onClick={() => {
                  focusBody(system.starKey)
                  if (window.matchMedia('(max-width: 900px)').matches) useSimStore.getState().setSidebarOpen(false)
                }}
                onPointerUp={blurOnPointerUp}
                title={`${star.name} 행성계로 이동`}
              >
                <span className="body-dot" style={{ background: '#9fe0b0' }} />
                {star.name}
                <small className="body-row-note">
                  행성 {system.planets.length} · {(star.distanceAU / LIGHT_YEAR_AU).toFixed(0)}광년
                </small>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** 우리 은하 (고르면 실제 스케일로 바꿔 은하 전체를 본다) */
function GalaxyRow() {
  const selected = useSimStore((state) => state.selectedId === GALAXY_KEY)
  return (
    <section>
      <h3>우리 은하</h3>
      <ul>
        <li>
          <button
            type="button"
            className={`body-row ${selected ? 'is-selected' : ''}`}
            onClick={() => {
              focusBody(GALAXY_KEY)
              if (window.matchMedia('(max-width: 900px)').matches) useSimStore.getState().setSidebarOpen(false)
            }}
            onPointerUp={blurOnPointerUp}
            title="우리 은하 전체 보기 (실제 크기)"
          >
            <span className="body-dot" style={{ background: '#c9b8ff' }} />
            우리 은하
            <small className="body-row-note">10만 광년</small>
          </button>
        </li>
      </ul>
    </section>
  )
}

export default function BodyList() {
  const open = useSimStore((state) => state.sidebarOpen)
  const touring = useSimStore((state) => state.tour !== null)
  // 지표면 관측 중에는 같은 자리에 관측 안내판이 있다
  const ground = useSimStore((state) => state.cameraMode === 'ground')
  if (!open || touring || ground) return null

  return (
    <nav className="body-list" aria-label="천체 목록">
      {GROUPS.map(({ title, kinds }) => (
        <section key={title}>
          <h3>{title}</h3>
          <ul>
            {BODY_IDS.filter((id) => kinds.includes(BODIES[id].kind)).map((id) => (
              <Row key={id} id={id} />
            ))}
          </ul>
        </section>
      ))}
      <StarRows />
      <ExoplanetRows />
      <GalaxyRow />
    </nav>
  )
}
