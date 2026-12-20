import { useEffect, useState } from 'react'
import { FACTS } from './introContent.js'

const FACT_MS = 8000

function Fact() {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % FACTS.length), FACT_MS)
    return () => clearInterval(timer)
  }, [])

  return (
    <p className="intro-fact" key={index}>
      {FACTS[index]}
    </p>
  )
}

export default function StartPage({ ready, progress, seen, onNext, onEnter }) {
  return (
    <div className="intro-start">
      <div className="intro-hero">
        <h1>태양계 시뮬레이터</h1>
        <p className="intro-tagline">지금 이 순간의 우주를, 실제 위치 그대로.</p>

        <div className="intro-launch">
          {ready ? (
            <>
              <button type="button" className="intro-primary" onClick={onNext}>
                시작하기
              </button>
              {seen && (
                <button type="button" className="intro-secondary" onClick={onEnter}>
                  안내 건너뛰고 바로 보기
                </button>
              )}
            </>
          ) : (
            <div className="intro-loading">
              <span>행성 표면을 불러오는 중</span>
              <span className="intro-percent">{progress}%</span>
              <div
                className="intro-bar"
                role="progressbar"
                aria-label="불러오기 진행률"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
              >
                <i style={{ transform: `scaleX(${progress / 100})` }} />
              </div>
            </div>
          )}
        </div>
      </div>

      <footer className="intro-start-footer">
        <Fact />
        <p className="intro-credit">텍스처 © Solar System Scope (CC BY 4.0)</p>
      </footer>
    </div>
  )
}
