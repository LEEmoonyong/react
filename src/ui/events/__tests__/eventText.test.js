import { describe, expect, it } from 'vitest'
import { eventText, groupOf, visibilityText } from '../eventText.js'

describe('현상 문구', () => {
  it('개기월식: 제목과 이어지는 시간', () => {
    const text = eventText({ type: 'lunarEclipse', kind: 'total', totalMinutes: 66.4, partialMinutes: 205 })
    expect(text.title).toBe('개기월식')
    expect(text.detail).toContain('개기 66분')
  })

  it('금환일식: 중심식이 지나는 곳을 남·북위와 동·서경으로', () => {
    const text = eventText({ type: 'solarEclipse', kind: 'annular', latitude: -12.3, longitude: -45.6 })
    expect(text.title).toBe('금환일식')
    expect(text.detail).toContain('남위 12도, 서경 46도')
  })

  it('충·최대 이각·달 근접', () => {
    expect(eventText({ type: 'opposition', bodyId: 'jupiter' }).title).toBe('목성 충')
    const elongation = eventText({ type: 'maxElongation', bodyId: 'mercury', elongationDeg: 18.12, visibility: 'evening' })
    expect(elongation.title).toBe('수성 동방 최대 이각 18.1도')
    expect(elongation.detail).toContain('해가 진 뒤 서쪽 하늘')
    const conjunction = eventText({ type: 'moonConjunction', bodyId: 'venus', separationDeg: 0.25 })
    expect(conjunction.title).toBe('달과 금성 0.3도 근접')
    expect(conjunction.detail).toContain('0.5배')
  })

  it('관측지에서 보이는지', () => {
    expect(visibilityText({ type: 'lunarEclipse', visible: true }, '서울')).toBe('서울에서 보입니다')
    expect(visibilityText({ type: 'lunarEclipse', visible: false }, '서울')).toContain('지평선 아래')
    expect(visibilityText({ type: 'solarEclipse', visible: false, local: null }, '서울')).toContain('보이지 않습니다')
    const local = visibilityText({ type: 'solarEclipse', visible: true, local: { kind: 'partial', obscuration: 0.372, altitudeDeg: 41.6 } }, '부산')
    expect(local).toBe('부산에서는 부분일식 · 최대 37% 가림 (해 고도 42도)')
    expect(visibilityText({ type: 'opposition' }, '서울')).toBe(null)
  })

  it('분류', () => {
    expect(groupOf({ type: 'solarEclipse' })).toBe('eclipse')
    expect(groupOf({ type: 'maxElongation' })).toBe('planet')
    expect(groupOf({ type: 'moonConjunction' })).toBe('moon')
  })
})
