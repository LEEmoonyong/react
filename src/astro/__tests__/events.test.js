import { describe, expect, it } from 'vitest'
import {
  astronomicalEvents,
  localSolarEclipse,
  lunarEclipseVisible,
  lunarEclipses,
  maxElongations,
  moonConjunctions,
  oppositions,
  separationDeg,
  solarEclipses,
} from '../events.js'
import { moonPhase } from '../moonPhase.js'
import { makeObserver } from '../observer.js'
import { calendarToJd, jdToCalendar, utToTT } from '../time.js'

const SEOUL = makeObserver({ latitude: 37.5665, longitude: 126.978, height: 38 })
const DALLAS = makeObserver({ latitude: 32.7767, longitude: -96.797, height: 131 })
const jd = (year, month, day) => calendarToJd({ year, month, day })
const date = (jdUT) => {
  const c = jdToCalendar(jdUT)
  return `${c.year}-${String(c.month).padStart(2, '0')}-${String(c.day).padStart(2, '0')}`
}

describe('월식', () => {
  const eclipses = lunarEclipses(jd(2025, 1, 1), jd(2027, 1, 1))

  it('2025-03-14·2025-09-07 개기월식, 2026-03-03 개기월식을 찾는다 (발표된 날짜와 같음)', () => {
    const total = eclipses.filter((e) => e.kind === 'total').map((e) => date(e.jdUT))
    expect(total).toContain('2025-03-14')
    expect(total).toContain('2025-09-07')
    expect(total).toContain('2026-03-03')
  })

  it('월식은 반드시 보름(망)에 일어난다 — 달 위상 계산과 교차 확인', () => {
    for (const eclipse of eclipses) {
      const elongation = moonPhase(utToTT(eclipse.jdUT)).elongationDeg
      expect(Math.abs(elongation - 180)).toBeLessThan(1.5)
    }
  })

  it('개기월식이 이어지는 시간은 부분식보다 짧고, 개기가 아니면 0분이다', () => {
    for (const eclipse of eclipses) {
      if (eclipse.kind === 'total') {
        expect(eclipse.totalMinutes).toBeGreaterThan(10)
        expect(eclipse.totalMinutes).toBeLessThan(eclipse.partialMinutes)
      } else expect(eclipse.totalMinutes).toBe(0)
    }
  })

  it('서울에서 보이는지: 2025-09-08 개기월식은 보이고, 2025-03-14 개기월식은 보이지 않는다', () => {
    const find = (day) => eclipses.find((e) => date(e.jdUT) === day)
    expect(lunarEclipseVisible(find('2025-09-07').jdUT, SEOUL)).toBe(true)
    expect(lunarEclipseVisible(find('2025-03-14').jdUT, SEOUL)).toBe(false)
  })
})

describe('일식', () => {
  const eclipses = solarEclipses(jd(2024, 1, 1), jd(2028, 1, 1))
  const find = (day) => eclipses.find((e) => date(e.jdUT) === day)

  it('2024-04-08·2026-08-12·2027-08-02 개기일식을 찾는다', () => {
    for (const day of ['2024-04-08', '2026-08-12', '2027-08-02']) {
      expect(find(day).kind).toBe('total')
    }
  })

  it('일식은 반드시 삭에 일어난다', () => {
    for (const eclipse of eclipses) {
      const elongation = moonPhase(utToTT(eclipse.jdUT)).elongationDeg
      expect(Math.min(elongation, 360 - elongation)).toBeLessThan(1.5)
    }
  })

  it('2027-08-02 개기일식의 중심식은 이집트 부근(북위 20–30°, 동경 25–40°)을 지난다', () => {
    const eclipse = find('2027-08-02')
    expect(eclipse.latitude).toBeGreaterThan(20)
    expect(eclipse.latitude).toBeLessThan(30)
    expect(eclipse.longitude).toBeGreaterThan(20)
    expect(eclipse.longitude).toBeLessThan(40)
  })

  it('관측지별로 다르게 보인다: 2024-04-08 일식은 댈러스에서 개기, 서울에서는 보이지 않는다', () => {
    const peak = find('2024-04-08').jdUT
    const dallas = localSolarEclipse(peak, DALLAS)
    expect(dallas.kind).toBe('total')
    expect(dallas.obscuration).toBeGreaterThan(0.99)
    expect(dallas.altitudeDeg).toBeGreaterThan(30)
    expect(dallas.endJdUT).toBeGreaterThan(dallas.beginJdUT)
    expect(localSolarEclipse(peak, SEOUL)).toBe(null)
  })
})

describe('행성의 충과 최대 이각', () => {
  it('2026년 목성 충 1월 10일, 2027년 화성 충 2월 19–20일', () => {
    const events = oppositions(jd(2026, 1, 1), jd(2027, 12, 31))
    const jupiter = events.find((e) => e.bodyId === 'jupiter')
    expect(date(jupiter.jdUT)).toBe('2026-01-10')
    const mars = events.find((e) => e.bodyId === 'mars')
    expect(['2027-02-19', '2027-02-20']).toContain(date(mars.jdUT))
  })

  it('충일 때는 해와 정반대(이각 170° 이상)에 있다', () => {
    for (const event of oppositions(jd(2026, 1, 1), jd(2028, 1, 1))) {
      expect(separationDeg('sun', event.bodyId, event.jdUT)).toBeGreaterThan(170)
    }
  })

  it('수성의 최대 이각은 18–28°, 금성은 45–47°이고 동방·서방이 번갈아 온다', () => {
    const mercury = maxElongations(jd(2026, 1, 1), jd(2028, 1, 1), ['mercury'])
    expect(mercury.length).toBeGreaterThan(8)
    for (const event of mercury) {
      expect(event.elongationDeg).toBeGreaterThan(17)
      expect(event.elongationDeg).toBeLessThan(29)
      expect(['morning', 'evening']).toContain(event.visibility)
    }
    const venus = maxElongations(jd(2026, 1, 1), jd(2031, 1, 1), ['venus'])
    expect(venus.length).toBeGreaterThan(4)
    for (const event of venus) {
      expect(event.elongationDeg).toBeGreaterThan(44)
      expect(event.elongationDeg).toBeLessThan(48)
    }
    expect(new Set(venus.map((e) => e.visibility)).size).toBe(2)
  })
})

describe('달과 행성의 근접', () => {
  it('찾은 시각이 실제로 각거리가 가장 작은 때이고, 6시간 전후보다 가깝다', () => {
    const events = moonConjunctions(jd(2026, 1, 1), jd(2026, 7, 1))
    expect(events.length).toBeGreaterThan(5)
    for (const event of events) {
      expect(event.separationDeg).toBeLessThanOrEqual(4)
      expect(separationDeg('moon', event.bodyId, event.jdUT - 0.25)).toBeGreaterThan(event.separationDeg)
      expect(separationDeg('moon', event.bodyId, event.jdUT + 0.25)).toBeGreaterThan(event.separationDeg)
    }
  })
})

describe('현상 목록', () => {
  it('시각순으로 정렬되고, 관측지를 주면 일식·월식에 보이는지가 붙는다', () => {
    const events = astronomicalEvents(jd(2026, 1, 1), 12, { observer: SEOUL })
    expect(events.length).toBeGreaterThan(30)
    for (let i = 1; i < events.length; i++) expect(events[i].jdUT).toBeGreaterThanOrEqual(events[i - 1].jdUT)
    const lunar = events.find((e) => e.type === 'lunarEclipse')
    expect(typeof lunar.visible).toBe('boolean')
    const solar = events.find((e) => e.type === 'solarEclipse')
    expect(solar.visible).toBe(Boolean(solar.local))
    expect(events.every((e) => e.jdUT >= jd(2026, 1, 1))).toBe(true)
  })
})
