import { describe, expect, it } from 'vitest'
import { BODY_IDS } from '../../../data/bodies.js'
import { searchBodies, toChosung } from '../searchBodies.js'

describe('toChosung', () => {
  it('한글은 초성으로, 나머지는 그대로', () => {
    expect(toChosung('지구')).toBe('ㅈㄱ')
    expect(toChosung('가니메데 A')).toBe('ㄱㄴㅁㄷ A')
  })
})

describe('searchBodies', () => {
  it('빈 검색어는 전체 목록', () => {
    expect(searchBodies('').length).toBe(BODY_IDS.length)
  })

  it('이름 앞부분이 맞는 것을 먼저 보여 준다', () => {
    expect(searchBodies('지')[0]).toBe('earth')
    expect(searchBodies('명왕')).toEqual(['pluto'])
  })

  it('초성으로 찾는다', () => {
    expect(searchBodies('ㅈㄱ')).toEqual(['earth'])
    expect(searchBodies('ㅁㅅ')).toEqual(['jupiter'])
    expect(searchBodies('ㅎㅅ')).toEqual(['mars'])
  })

  it('영어 이름으로 찾는다', () => {
    expect(searchBodies('Jup')).toEqual(['jupiter'])
    expect(searchBodies('luna')).toEqual(['moon'])
  })

  it('종류와 모행성 이름으로 찾는다', () => {
    expect(searchBodies('위성')).toEqual(['moon', 'io', 'europa', 'ganymede', 'callisto'])
    expect(searchBodies('목성')).toEqual(['jupiter', 'io', 'europa', 'ganymede', 'callisto'])
  })

  it('혜성과 소행성을 찾는다', () => {
    expect(searchBodies('혜성')).toEqual(['halley', 'churyumov'])
    expect(searchBodies('67p')).toEqual(['churyumov'])
    expect(searchBodies('소행성')).toEqual(['vesta', 'pallas', 'eros', 'bennu'])
  })

  it('탐사선을 찾는다', () => {
    expect(searchBodies('보이저')).toEqual(['voyager1', 'voyager2'])
    expect(searchBodies('ㅂㅇㅈ')).toEqual(['voyager1', 'voyager2'])
    expect(searchBodies('new hor')).toEqual(['newHorizons'])
    expect(searchBodies('탐사선')).toEqual(['voyager1', 'voyager2', 'newHorizons', 'pioneer10', 'pioneer11'])
  })

  it('맞는 것이 없으면 빈 목록', () => {
    expect(searchBodies('안드로메다')).toEqual([])
  })
})
