import { useLabStore } from '../../lab/labStore.js'
import { Choices } from './controls.jsx'

// 꾸미기: 색, 무늬, 노즈콘, 날개, 불꽃과 궤적 색. 성능에는 영향을 주지 않는다.

const PATTERNS = [
  { id: 'plain', name: '민무늬' },
  { id: 'stripe', name: '세로 줄' },
  { id: 'band', name: '가로 띠' },
  { id: 'checker', name: '체크' },
  { id: 'fade', name: '그러데이션' },
  { id: 'half', name: '반반' },
]
const NOSES = [
  { id: 'ogive', name: '곡선형' },
  { id: 'cone', name: '원뿔' },
  { id: 'round', name: '둥근 돔' },
  { id: 'blunt', name: '뭉툭' },
]
const FIN_COUNTS = [0, 3, 4, 6].map((n) => ({ id: n, name: n ? `${n}개` : '없음' }))
const FIN_SHAPES = [
  { id: 'swept', name: '뒤로 젖힌' },
  { id: 'delta', name: '삼각' },
  { id: 'round', name: '둥근' },
]
const THEMES = [
  { name: '클래식', body: '#f2f4f7', accent: '#e2483d', flame: '#ffb347', trail: '#6fe3ff' },
  { name: '한밤', body: '#1c2740', accent: '#f4c542', flame: '#7ab8ff', trail: '#f4c542' },
  { name: '민트', body: '#e6fbf3', accent: '#17a67c', flame: '#8dffd0', trail: '#5ff0b8' },
  { name: '딸기우유', body: '#fff0f3', accent: '#f0628c', flame: '#ff9ec0', trail: '#ff8fb5' },
  { name: '태극', body: '#ffffff', accent: '#0f4c9e', flame: '#ff5a4d', trail: '#ff7a6b' },
  { name: '화성', body: '#3a2a28', accent: '#e8743b', flame: '#ffcf6b', trail: '#ff9a5c' },
]
const NAMES = ['별똥별', '은하수', '새벽별', '해오름', '미리내', '누리빛', '꿈나래', '달토끼', '한빛', '솔바람', '푸른고래', '가온', '첫눈', '윤슬', '불꽃놀이', '모험가']
const pick = (items) => items[Math.floor(Math.random() * items.length)]

const COLORS = [
  ['body', '몸체'],
  ['accent', '포인트'],
  ['flame', '불꽃'],
  ['trail', '비행 궤적'],
]

export default function StylePanel() {
  const { name, style } = useLabStore((state) => state.design)
  const { patchDesign, patchStyle } = useLabStore.getState()
  const shuffle = () => {
    const { name: _theme, ...colors } = pick(THEMES)
    patchStyle({ ...colors, pattern: pick(PATTERNS).id, nose: pick(NOSES).id, fins: pick(FIN_COUNTS).id, finShape: pick(FIN_SHAPES).id })
  }
  return (
    <>
      <div className="lab-row lab-name-row">
        <label className="lab-date">
          <span>이름 (로켓 옆면에도 새겨집니다)</span>
          <input type="text" value={name} maxLength={16} placeholder="예: 별똥별 1호" onChange={(event) => patchDesign({ name: event.target.value })} />
        </label>
        <button type="button" className="lab-add" onClick={() => patchDesign({ name: `${pick(NAMES)} ${1 + Math.floor(Math.random() * 9)}호` })}>이름 추천</button>
        <button type="button" className="lab-add" onClick={shuffle}>디자인 섞기</button>
      </div>
      <fieldset className="lab-field">
        <legend>색 조합</legend>
        <div className="lab-themes">
          {THEMES.map(({ name: theme, ...colors }) => (
            <button key={theme} type="button" onClick={() => patchStyle(colors)}>
              <i style={{ background: `linear-gradient(90deg, ${colors.body} 0 50%, ${colors.accent} 50% 80%, ${colors.flame} 80%)` }} />
              {theme}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="lab-colors">
        {COLORS.map(([key, label]) => (
          <label key={key}>
            <input type="color" value={style[key]} onChange={(event) => patchStyle({ [key]: event.target.value })} />
            {label}
          </label>
        ))}
      </div>
      <Choices label="무늬" compact options={PATTERNS} value={style.pattern} onChange={(pattern) => patchStyle({ pattern })} />
      <Choices label="머리 모양" compact options={NOSES} value={style.nose} onChange={(nose) => patchStyle({ nose })} />
      <Choices label="날개 수" compact options={FIN_COUNTS} value={style.fins} onChange={(fins) => patchStyle({ fins })} />
      {style.fins > 0 && <Choices label="날개 모양" compact options={FIN_SHAPES} value={style.finShape} onChange={(finShape) => patchStyle({ finShape })} />}
    </>
  )
}
