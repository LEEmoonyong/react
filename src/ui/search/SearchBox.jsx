import { useEffect, useRef, useState } from 'react'
import { BODIES } from '../../data/bodies.js'
import { KIND_LABEL } from '../../data/bodyInfo.js'
import { useSimStore } from '../../store/useSimStore.js'
import { useNearbyStars } from '../../sim/nearbyStars.js'
import { focusBody } from '../focusBody.js'
import { searchBodies, searchGalaxy, searchStars } from './searchBodies.js'

const MAX_RESULTS = 8

// 천체 검색 (/). 한글·초성·영어로 찾고, Enter로 그 천체로 날아간다.
export default function SearchBox() {
  const setSearchOpen = useSimStore((state) => state.setSearchOpen)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef(null)

  useEffect(() => {
    input.current?.focus()
  }, [])

  const { stars, byKey } = useNearbyStars()
  // 태양계 천체를 먼저, 남는 자리에 근처 항성
  const bodyResults = searchBodies(query)
  const results = [...bodyResults, ...searchGalaxy(query), ...searchStars(query, stars)].slice(0, MAX_RESULTS)
  const close = () => setSearchOpen(false)
  const choose = (id) => {
    focusBody(id)
    close()
  }

  return (
    <div className="search-box" role="search">
      <input
        ref={input}
        type="search"
        value={query}
        placeholder="천체·별 이름 (예: 지구, ㅁㅅ, 시리우스)"
        aria-label="천체 검색"
        aria-controls="search-results"
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
        }}
        onBlur={close}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            close()
          } else if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActive((i) => Math.min(i + 1, results.length - 1))
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((i) => Math.max(i - 1, 0))
          } else if (event.key === 'Enter' && results[active]) {
            event.preventDefault()
            choose(results[active])
          }
        }}
      />
      <ul id="search-results" className="search-results">
        {results.length === 0 && <li className="search-empty">찾는 천체가 없습니다</li>}
        {results.map((id, i) => {
          const body = BODIES[id]
          const galaxy = id === 'milkyway'
          const star = body || galaxy ? null : byKey.get(id)
          const color = body?.color ?? (galaxy ? '#c9b8ff' : '#ffe7b0')
          const detail = body
            ? `${KIND_LABEL[body.kind]}${body.parent ? ` · ${BODIES[body.parent].name}` : ''}`
            : galaxy
              ? '은하 · 중심까지 2만 6,600광년'
              : `별 · ${(star.distanceAU / 63_241.077).toFixed(1)}광년`
          return (
            <li key={id}>
              <button
                type="button"
                className={i === active ? 'is-active' : ''}
                // 누르는 동안 입력칸이 포커스를 잃어 목록이 닫히지 않게 한다
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(id)}
                onPointerEnter={() => setActive(i)}
              >
                <span className="body-dot" style={{ background: color }} />
                {body?.name ?? (galaxy ? '우리 은하' : star.name)}
                <small>{detail}</small>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
