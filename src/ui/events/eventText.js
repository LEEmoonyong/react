import { BODIES } from '../../data/bodies.js'

// 천문 현상(astro/events.js의 결과) → 화면에 보여 줄 한국어 문구. 순수 함수라 테스트로 확인한다.

const LUNAR_KIND = { penumbral: '반영월식', partial: '부분월식', total: '개기월식' }
const SOLAR_KIND = { partial: '부분일식', annular: '금환일식', total: '개기일식', hybrid: '혼성일식' }
const LUNAR_DETAIL = {
  penumbral: '달이 지구의 옅은 그림자(반영)만 지나가 조금 어두워집니다.',
  partial: '달의 일부가 지구의 본그림자에 들어가 한쪽이 깎여 보입니다.',
  total: '달 전체가 지구의 본그림자에 들어가 붉게 보입니다.',
}
const SOLAR_DETAIL = {
  partial: '달이 해의 일부를 가립니다.',
  annular: '달이 해보다 작게 보여 가장자리가 반지처럼 남습니다.',
  total: '달이 해를 완전히 가려 코로나가 보입니다.',
  hybrid: '지역에 따라 개기로도, 금환으로도 보입니다.',
}
/** 최대 이각: 해 동쪽이면 초저녁 서쪽 하늘, 서쪽이면 새벽 동쪽 하늘 */
const ELONGATION_SIDE = {
  evening: { name: '동방', when: '해가 진 뒤 서쪽 하늘' },
  morning: { name: '서방', when: '해 뜨기 전 동쪽 하늘' },
}

const name = (id) => BODIES[id]?.name ?? id
const degrees = (value, digits = 0) => `${value.toFixed(digits)}도`
const percent = (value) => `${Math.round(value * 100)}%`
const minutes = (value) => `${Math.round(value)}분`
/** 보름달의 겉보기 지름은 약 0.5도 */
const moonWidths = (separationDeg) => (separationDeg / 0.5).toFixed(1)

/** 관측지에서 어떻게 보이는지 한 줄 (모르면 null) */
export function visibilityText(event, siteName) {
  if (event.type === 'lunarEclipse') {
    if (event.visible === null || event.visible === undefined) return null
    return event.visible ? `${siteName}에서 보입니다` : `${siteName}에서는 달이 지평선 아래입니다`
  }
  if (event.type === 'solarEclipse') {
    if (!event.local) return event.visible === false ? `${siteName}에서는 보이지 않습니다` : null
    const kind = SOLAR_KIND[event.local.kind] ?? '일식'
    return `${siteName}에서는 ${kind} · 최대 ${percent(event.local.obscuration)} 가림 (해 고도 ${degrees(event.local.altitudeDeg)})`
  }
  return null
}

/** 현상 한 건의 제목·설명 */
export function eventText(event) {
  switch (event.type) {
    case 'lunarEclipse': {
      const detail = LUNAR_DETAIL[event.kind]
      const duration = event.kind === 'total' ? ` 개기 ${minutes(event.totalMinutes)}` : event.kind === 'partial' ? ` 부분식 ${minutes(event.partialMinutes)}` : ''
      return { title: LUNAR_KIND[event.kind] ?? '월식', detail: `${detail}${duration ? ` 이어지는 시간은${duration}입니다.` : ''}` }
    }
    case 'solarEclipse': {
      const where =
        event.latitude === null
          ? ''
          : ` 중심식은 ${event.latitude >= 0 ? '북위' : '남위'} ${degrees(Math.abs(event.latitude))}, ${event.longitude >= 0 ? '동경' : '서경'} ${degrees(Math.abs(event.longitude))} 부근을 지납니다.`
      return { title: SOLAR_KIND[event.kind] ?? '일식', detail: `${SOLAR_DETAIL[event.kind] ?? ''}${where}` }
    }
    case 'opposition':
      return {
        title: `${name(event.bodyId)} 충`,
        detail: '해의 반대편에 와서 해가 지면 떠오르고 밤새 보입니다. 지구와 가까워 한 해 중 가장 밝고 크게 보일 때입니다.',
      }
    case 'maxElongation': {
      const side = ELONGATION_SIDE[event.visibility] ?? { name: '', when: '' }
      return {
        title: `${name(event.bodyId)} ${side.name} 최대 이각 ${degrees(event.elongationDeg, 1)}`,
        detail: `해에서 가장 멀리 떨어져 보여 관측하기 좋습니다. ${side.when}에서 찾을 수 있습니다.`,
      }
    }
    case 'moonConjunction':
      return {
        title: `달과 ${name(event.bodyId)} ${degrees(event.separationDeg, 1)} 근접`,
        detail: `하늘에서 보름달 지름의 약 ${moonWidths(event.separationDeg)}배까지 가까워집니다. 맨눈으로도 잘 보입니다.`,
      }
    default:
      return { title: '천문 현상', detail: '' }
  }
}

/** 목록에서 쓰는 분류 이름 */
export const EVENT_GROUPS = [
  { id: 'eclipse', name: '일식·월식', types: ['solarEclipse', 'lunarEclipse'] },
  { id: 'planet', name: '행성', types: ['opposition', 'maxElongation'] },
  { id: 'moon', name: '달과의 근접', types: ['moonConjunction'] },
]

export const groupOf = (event) => EVENT_GROUPS.find((group) => group.types.includes(event.type))?.id ?? 'other'
