import { describe, expect, it } from 'vitest'
import { MAX_INDEX, formatRate, indexToRate, rateToIndex } from '../speedScale.js'

describe('speedScale', () => {
  it('가운데는 멈춤이다', () => {
    expect(indexToRate(0)).toBe(0)
    expect(formatRate(0)).toBe('멈춤')
  })

  it('오른쪽으로 갈수록 빨라지고 왼쪽은 과거로 간다', () => {
    expect(indexToRate(1)).toBe(1)
    expect(indexToRate(6)).toBe(86_400)
    expect(indexToRate(-6)).toBe(-86_400)
    for (let i = 1; i < MAX_INDEX; i++) {
      expect(indexToRate(i + 1)).toBeGreaterThan(indexToRate(i))
    }
  })

  it('범위를 넘는 눈금은 잘린다', () => {
    expect(indexToRate(99)).toBe(indexToRate(MAX_INDEX))
    expect(indexToRate(-99)).toBe(indexToRate(-MAX_INDEX))
  })

  it('속도와 눈금이 서로 되돌아온다', () => {
    for (let i = -MAX_INDEX; i <= MAX_INDEX; i++) {
      expect(rateToIndex(indexToRate(i))).toBe(i)
    }
  })

  it('눈금 사이의 속도는 가장 가까운 눈금으로 간다', () => {
    expect(rateToIndex(80_000)).toBe(6)
    expect(rateToIndex(-80_000)).toBe(-6)
  })

  it('속도를 한국어로 표시한다', () => {
    expect(formatRate(86_400)).toBe('미래로 1일/초')
    expect(formatRate(-365.25 * 86_400)).toBe('과거로 1년/초')
    expect(formatRate(1)).toBe('실시간')
  })
})
