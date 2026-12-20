import { useEffect, useRef } from 'react'
import { KEYMAP } from '../../input/keymap.js'
import { FEATURES, GUIDE_PAGES, USAGE } from './introContent.js'

const isTouch = () => window.matchMedia?.('(pointer: coarse)').matches ?? false

function About() {
  return (
    <>
      <p className="intro-lead">
        태양계 천체의 실제 위치를 계산해 보여 주는 교육용 3D 시뮬레이터입니다. 지금의 우주를 그대로 보거나, 수천 년 전이나
        먼 미래로 시간을 옮겨 볼 수 있습니다.
      </p>
      <dl className="intro-list">
        {FEATURES.map(({ title, text }) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function Usage() {
  const touch = isTouch()
  return (
    <dl className="intro-list">
      {USAGE.map((item) => (
        <div key={item.title}>
          <dt>{item.title}</dt>
          <dd>{(touch && item.touch) || item.text}</dd>
        </div>
      ))}
    </dl>
  )
}

/** 터치 기기에서는 터치 조작 표부터 보여 준다 */
const keymapFor = (touch) =>
  touch ? [...KEYMAP].sort((a, b) => b.group.includes('터치') - a.group.includes('터치')) : KEYMAP

function Shortcuts() {
  return (
    <>
      <p className="intro-lead">
        외우지 않아도 됩니다. 시뮬레이터에서 <kbd>H</kbd>나 오른쪽 위 <kbd>?</kbd> 버튼을 누르면 언제든 다시 볼 수 있습니다.
      </p>
      <div className="intro-keymap">
        {keymapFor(isTouch()).map(({ group, keys }) => (
          <section key={group}>
            <h3>{group}</h3>
            <dl>
              {keys.map(([key, action]) => (
                <div key={key}>
                  <dt>
                    <kbd>{key}</kbd>
                  </dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </>
  )
}

const CONTENT = { about: About, usage: Usage, keys: Shortcuts }

export default function GuidePage({ index, onGo, onEnter }) {
  const body = useRef(null)
  const { id: pageId, title } = GUIDE_PAGES[index]
  const Content = CONTENT[pageId]
  const last = index === GUIDE_PAGES.length - 1

  // 쪽이 바뀌면 맨 위부터 보이고, 위아래 방향키로 바로 스크롤할 수 있게 한다
  useEffect(() => {
    body.current.scrollTop = 0
    body.current.focus({ preventScroll: true })
  }, [index])

  return (
    <div className="intro-guide">
      <header className="intro-guide-header">
        <nav aria-label="안내 쪽">
          {GUIDE_PAGES.map(({ id, tab }, i) => (
            <button key={id} type="button" aria-current={i === index ? 'step' : undefined} onClick={() => onGo(i)}>
              {tab}
            </button>
          ))}
        </nav>
        {!last && (
          <button type="button" className="intro-secondary" onClick={onEnter}>
            건너뛰기
          </button>
        )}
      </header>

      <div className="intro-guide-body" ref={body} tabIndex={-1} key={index}>
        <h2>{title}</h2>
        <Content />
      </div>

      <footer className="intro-guide-footer">
        <button type="button" className="intro-secondary" onClick={() => onGo(index - 1)}>
          이전
        </button>
        <button type="button" className="intro-primary" onClick={() => (last ? onEnter() : onGo(index + 1))}>
          {last ? '태양계로 들어가기' : '다음'}
        </button>
      </footer>
    </div>
  )
}
