import { describe, expect, it } from 'vitest'
import {
  formatArcseconds,
  formatDistanceAU,
  formatDurationSeconds,
  formatKoreanNumber,
  formatLongDistance,
  formatPeriodDays,
  formatRadiusKm,
  formatRotationHours,
  formatScientific,
} from '../format.js'

describe('정보 패널 숫자 표시', () => {
  it('큰 수를 만·억 단위로 읽는다', () => {
    expect(formatKoreanNumber(9_999)).toBe('9,999')
    expect(formatKoreanNumber(58_232)).toBe('58,232')
    expect(formatKoreanNumber(384_400)).toBe('384,400')
    expect(formatKoreanNumber(152_100_000)).toBe('1억 5,210만')
    expect(formatKoreanNumber(4_500_000_000)).toBe('45억')
    expect(formatKoreanNumber(199_996_000)).toBe('2억')
    expect(formatKoreanNumber(99_999_999)).toBe('99,999,999')
    expect(formatKoreanNumber(8_091_257_998_540_000)).toBe('8,091조 2,580억')
    expect(formatKoreanNumber(3e12)).toBe('3조')
  })

  it('AU 거리를 km와 함께 보여 준다', () => {
    expect(formatDistanceAU(1)).toBe('1.0000 AU (1억 4,960만 km)')
  })

  it('시간 길이를 알맞은 단위로 쓴다', () => {
    expect(formatDurationSeconds(499)).toBe('8분 19초')
    expect(formatDurationSeconds(4 * 3600 + 600)).toBe('4시간 10분')
    expect(formatDurationSeconds(2 * 86_400 + 3 * 3600)).toBe('2일 3시간')
  })

  it('공전 주기가 1년을 넘으면 년도 함께 쓴다', () => {
    expect(formatPeriodDays(88)).toBe('88.0일')
    expect(formatPeriodDays(4332.6)).toBe('4,333일 (11.86년)')
  })

  it('역자전은 따로 표시한다', () => {
    expect(formatRotationHours(23.9345)).toBe('23.93시간')
    expect(formatRotationHours(-5832.5)).toBe('243.0일 (역자전)')
  })

  it('과학적 표기법을 쓴다', () => {
    expect(formatScientific(5.97e24)).toBe('5.97 × 10²⁴')
    expect(formatScientific(1.989e30)).toBe('1.99 × 10³⁰')
  })

  it('작은 각도는 초각·분각으로 쓴다', () => {
    expect(formatArcseconds(12.4)).toBe('12″')
    expect(formatArcseconds(204)).toBe('3.4′')
    expect(formatArcseconds(4500)).toBe('1.25°')
  })
})

describe('formatRadiusKm', () => {
  it('크기에 맞는 단위로 쓴다', () => {
    expect(formatRadiusKm(6371)).toBe('6,371 km')
    expect(formatRadiusKm(8.4)).toBe('8.4 km')
    expect(formatRadiusKm(5.5)).toBe('5.5 km')
    expect(formatRadiusKm(0.245)).toBe('245 m')
  })
})

describe('formatLongDistance', () => {
  it('거리에 맞춰 km, AU, 광년을 고른다', () => {
    expect(formatLongDistance(0.0001)).toBe('14,960 km')
    expect(formatLongDistance(5.2)).toBe('5.2000 AU (7억 7,791만 km)')
    expect(formatLongDistance(276_000)).toBe('4.36광년 (276,000 AU)')
    expect(formatLongDistance(63_241.077 * 25)).toBe('25.0광년 (1,581,027 AU)')
  })
})
