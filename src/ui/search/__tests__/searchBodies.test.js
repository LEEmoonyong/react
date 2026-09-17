import { describe, expect, it } from 'vitest'
import { BODY_IDS } from '../../../data/bodies.js'
import { searchBodies, searchGalaxy, searchPlanets, searchStars, toChosung } from '../searchBodies.js'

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

describe('searchStars', () => {
  const stars = [
    { key: 'star:1', name: '프록시마 센타우리', proper: 'Proxima Centauri', bayerFlamsteed: null },
    { key: 'star:2', name: '시리우스', proper: 'Sirius', bayerFlamsteed: '9Alp CMa' },
    { key: 'star:3', name: '고래자리 τ', proper: null, bayerFlamsteed: '52Tau Cet' },
    { key: 'star:4', name: '글리제 65A', proper: null, bayerFlamsteed: null },
  ]

  it('한국어·초성·영어 이름으로 찾고, 이름 없는 별은 뺀다', () => {
    expect(searchStars('시리', stars)).toEqual(['star:2'])
    expect(searchStars('ㅍㄹㅅㅁ', stars)).toEqual(['star:1'])
    expect(searchStars('proxima', stars)).toEqual(['star:1'])
    expect(searchStars('고래', stars)).toEqual(['star:3'])
    expect(searchStars('글리제', stars)).toEqual([])
    expect(searchStars('', stars)).toEqual([])
  })
})

describe('searchGalaxy', () => {
  it('우리 은하·은하수·궁수자리 A*·초성·영어로 찾는다', () => {
    for (const query of ['우리 은하', '은하수', '은하', '궁수자리 a*', 'ㅇㄹㅇㅎ', 'milky', 'sgr a']) {
      expect(searchGalaxy(query)).toEqual(['milkyway'])
    }
    expect(searchGalaxy('지구')).toEqual([])
    expect(searchGalaxy('')).toEqual([])
  })
})

describe('searchPlanets', () => {
  const planets = [
    { key: 'planet:trappist-1:e', name: '트라피스트-1 e', archiveName: 'TRAPPIST-1 e' },
    { key: 'planet:proxima-cen:b', name: '프록시마 센타우리 b', archiveName: 'Proxima Cen b' },
  ]
  it('한국어·목록 이름·초성으로 찾는다', () => {
    expect(searchPlanets('트라피스트', planets)).toEqual(['planet:trappist-1:e'])
    expect(searchPlanets('proxima cen b', planets)).toEqual(['planet:proxima-cen:b'])
    expect(searchPlanets('ㅍㄹㅅ', planets)).toEqual(['planet:proxima-cen:b'])
    expect(searchPlanets('', planets)).toEqual([])
  })
})
