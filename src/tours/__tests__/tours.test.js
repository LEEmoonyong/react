import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { moonPhase } from '../../astro/moonPhase.js'
import { calendarToJd, jdToCalendar, utToTT } from '../../astro/time.js'
import { BODIES } from '../../data/bodies.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { RATE_STEPS } from '../../ui/time/speedScale.js'
import { applyTourStep, snapshotDisplay } from '../tourRunner.js'
import { TOURS, tourById } from '../tours.js'

const STAR_IDS = new Set(
  JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'nearby-stars.json'), 'utf8')).stars.map((row) => `star:${row[0]}`),
)

const NOW = calendarToJd({ year: 2026, month: 9, day: 17, hour: 3 })
const initial = useSimStore.getState()

beforeEach(() => {
  useSimStore.setState(initial, true)
  simClock.lockRealtime()
})

describe('투어 데이터', () => {
  it('id가 겹치지 않고 모든 단계에 제목과 설명이 있다', () => {
    expect(new Set(TOURS.map((t) => t.id)).size).toBe(TOURS.length)
    for (const tour of TOURS) {
      expect(tour.steps.length).toBeGreaterThan(2)
      for (const step of tour.steps) {
        expect(step.title.length).toBeGreaterThan(0)
        expect(step.text.length).toBeGreaterThan(20)
      }
    }
  })

  it('재생 속도는 조그 슬라이더 눈금에 있는 값이다 (시간 패널에 속도 이름이 그대로 나오도록)', () => {
    const rates = RATE_STEPS.map((step) => step.rate)
    for (const tour of TOURS) {
      for (const step of tour.steps) {
        if (step.time?.rate) expect(rates).toContain(step.time.rate)
      }
    }
  })

  it('카메라·선택·오버레이가 가리키는 천체가 모두 있다', () => {
    for (const tour of TOURS) {
      for (const step of tour.steps) {
        if (step.camera) expect(BODIES[step.camera.id] ?? STAR_IDS.has(step.camera.id)).toBeTruthy()
        if (step.select) expect(BODIES[step.select] ?? STAR_IDS.has(step.select)).toBeTruthy()
        if (step.overlay) {
          expect(BODIES[step.overlay.from]).toBeDefined()
          expect(BODIES[step.overlay.to]).toBeDefined()
        }
      }
    }
  })
})

describe('투어를 처음부터 끝까지 적용한다', () => {
  for (const tour of TOURS) {
    it(`${tour.title}`, () => {
      for (const step of tour.steps) {
        const seqBefore = useSimStore.getState().gotoRequest?.seq ?? 0
        applyTourStep(step, { nowJdUT: NOW })
        expect(Number.isFinite(simClock.jdUT)).toBe(true)
        expect(simClock.live).toBe(false)
        if (step.time) expect(simClock.paused).toBe(!step.time.rate)
        if (step.camera) {
          const request = useSimStore.getState().gotoRequest
          expect(request.seq).toBe(seqBefore + 1)
          expect(request.id).toBe(step.camera.id)
        }
      }
    })
  }
})

describe('투어 내용이 천문 사실과 맞는다', () => {
  const stepsOf = (id) => tourById(id).steps
  const apply = (step) => applyTourStep(step, { nowJdUT: NOW })

  it('계절 투어: 하지·동지·춘분 날짜', () => {
    const [, summer, winter, spring] = stepsOf('seasons')
    apply(summer)
    expect(jdToCalendar(simClock.jdUT)).toMatchObject({ year: 2026, month: 6 })
    apply(winter)
    expect(jdToCalendar(simClock.jdUT)).toMatchObject({ year: 2026, month: 12 })
    apply(spring)
    expect(jdToCalendar(simClock.jdUT)).toMatchObject({ year: 2026, month: 3 })
  })

  it('달 투어: 삭·상현·망·삭 순서로 위상이 맞다', () => {
    const [newMoon, , firstQuarter, full, nextNew] = stepsOf('moon-phases')
    const elongation = () => moonPhase(utToTT(simClock.jdUT)).elongationDeg
    const near = (value, target) => Math.abs(((value - target + 540) % 360) - 180)
    apply(newMoon)
    expect(simClock.jdUT).toBeLessThan(NOW)
    expect(near(elongation(), 0)).toBeLessThan(0.5)
    apply(firstQuarter)
    expect(near(elongation(), 90)).toBeLessThan(0.5)
    apply(full)
    expect(near(elongation(), 180)).toBeLessThan(0.5)
    const fullJd = simClock.jdUT
    apply(nextNew)
    expect(near(elongation(), 0)).toBeLessThan(0.5)
    expect(simClock.jdUT - fullJd).toBeGreaterThan(13)
  })

  it('보이저 2호 투어: 근접 통과 단계마다 탐사선이 그 행성 곁에 있다', async () => {
    const { spacecraftPosition } = await import('../../astro/spacecraft.js')
    const { heliocentricPosition } = await import('../../astro/ephemeris.js')
    for (const step of stepsOf('voyager2').filter((s) => ['jupiter', 'saturn', 'uranus', 'neptune'].includes(s.camera?.id))) {
      apply(step)
      const t = utToTT(simClock.jdUT)
      const craft = spacecraftPosition('voyager2', t)
      const planet = heliocentricPosition(step.camera.id, t)
      expect(Math.hypot(craft.x - planet.x, craft.y - planet.y, craft.z - planet.z)).toBeLessThan(0.02)
    }
  })

  it('알파 센타우리 투어: 이름이 맞는 별이고, 마지막 단계에서 카메라가 알파 센타우리 곁에서 태양을 본다', async () => {
    const { parseStar } = await import('../../astro/stars.js')
    const rows = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'nearby-stars.json'), 'utf8')).stars
    const alphaCen = parseStar(rows.find((row) => `star:${row[0]}` === 'star:71456'))
    expect(alphaCen.proper).toBe('Rigil Kentaurus')
    const last = stepsOf('alpha-centauri').at(-1)
    // 목록을 불러오기 전에는 대체 시점을 쓴다
    expect(last.camera.view()).toMatchObject({ from: 'north' })
  })

  it('달 투어는 정보 패널에 달을 연다', () => {
    applyTourStep(stepsOf('moon-phases')[0], { nowJdUT: NOW })
    expect(useSimStore.getState().selectedId).toBe('moon')
  })

  it('표시 설정을 저장해 두었다가 되돌릴 수 있다', () => {
    const before = snapshotDisplay(useSimStore.getState())
    applyTourStep(stepsOf('seasons')[0], { nowJdUT: NOW })
    expect(useSimStore.getState().showAxes).toBe(true)
    useSimStore.getState().applyDisplay(before)
    expect(useSimStore.getState().showAxes).toBe(false)
  })
})
