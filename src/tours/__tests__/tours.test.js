import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { moonPhase } from '../../astro/moonPhase.js'
import { calendarToJd, jdToCalendar, utToTT } from '../../astro/time.js'
import { BODIES } from '../../data/bodies.js'
import { GALAXY_KEY, galacticDirectionScene } from '../../sim/galaxyScene.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { RATE_STEPS } from '../../ui/time/speedScale.js'
import { applyTourStep, snapshotDisplay } from '../tourRunner.js'
import { TOURS, tourById } from '../tours.js'

const EXOPLANETS = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'exoplanets.json'), 'utf8'))
const STAR_IDS = new Set([
  ...JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'nearby-stars.json'), 'utf8')).stars.map((row) => `star:${row[0]}`),
  // HYG에 없는 외계행성 주인 별
  ...EXOPLANETS.systems.filter((system) => system.starId === null).map((system) => `star:x-${system.id}`),
])
const PLANET_IDS = new Set(EXOPLANETS.systems.flatMap((system) => system.planets.map((row) => `planet:${system.id}:${row[0]}`)))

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
        const known = (id) => Boolean(BODIES[id]) || STAR_IDS.has(id) || PLANET_IDS.has(id) || id === GALAXY_KEY
        if (step.camera) expect(known(step.camera.id)).toBe(true)
        if (step.select) expect(known(step.select)).toBe(true)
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

  it('우리 은하 투어: 실제 스케일로 은하를 위·옆에서 보고, 마지막에 태양 너머 은하 중심(궁수자리) 쪽을 본다', () => {
    const steps = stepsOf('milky-way')
    apply(steps[0])
    expect(useSimStore.getState().scaleMode).toBe('real')
    const top = steps.find((step) => step.title === '위에서 본 우리 은하')
    apply(top)
    expect(useSimStore.getState().gotoRequest.id).toBe(GALAXY_KEY)
    const north = galacticDirectionScene(0, 90)
    const [x, y, z] = top.camera.view.direction
    expect(x * north.x + y * north.y + z * north.z).toBeCloseTo(1, 6)
    const last = steps.at(-1)
    apply(last)
    expect(useSimStore.getState().showGalacticGrid).toBe(true)
    // 카메라는 태양에서 은하 반중심 쪽에 있으므로, 태양을 보면 그 너머가 은하 중심이다
    const center = galacticDirectionScene(0, 0)
    const [cx, cy, cz] = last.camera.view.direction
    expect(cx * center.x + cy * center.y + cz * center.z).toBeLessThan(-0.99)
  })

  it('외계행성 투어: 행성이 실제로 그 별의 행성이고, 목록을 불러오기 전에는 대체 시점을 쓴다', () => {
    const steps = stepsOf('exoplanets')
    const systemOf = (starKey) =>
      EXOPLANETS.systems.find((system) => (system.starId === null ? `star:x-${system.id}` : `star:${system.starId}`) === starKey)
    expect(systemOf('star:70666').host).toBe('Proxima Cen')
    expect(systemOf('star:112997').host).toBe('51 Peg')
    expect(systemOf('star:x-trappist-1').planets).toHaveLength(7)
    for (const step of steps) {
      if (step.select?.startsWith('planet:')) {
        const [, systemId] = step.select.split(':')
        const cameraSystem = systemOf(step.camera.id) ?? EXOPLANETS.systems.find((system) => step.camera.id.includes(system.id))
        expect(cameraSystem.id).toBe(systemId)
      }
    }
    expect(steps[3].camera.view()).toMatchObject({ from: 'north' })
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
