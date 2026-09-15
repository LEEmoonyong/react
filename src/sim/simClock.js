import { SECONDS_PER_DAY } from '../astro/constants.js'
import { jdFromDate, utToTT } from '../astro/time.js'

// 시뮬레이션 시각. React state가 아니라 가변 객체로 두고 매 프레임 갱신한다.
// UI는 subscribeClock으로 10 Hz 정도만 구독한다 (프레임마다 리렌더링하지 않도록).
//
// jdUT: 표시·입력용 시각(UT ≈ UTC), jdTT: 궤도 계산용 시각(TT)
// rate: 실제 1초 동안 흐르는 시뮬레이션 초. 음수는 과거로.
// live: "태양시 고정" 상태 — 매 프레임 실제 시계에 맞춘다.

const nowJdUT = () => jdFromDate(new Date())

export const simClock = {
  jdUT: nowJdUT(),
  jdTT: utToTT(nowJdUT()),
  rate: 1,
  paused: false,
  live: true,

  setJdUT(jd) {
    this.jdUT = jd
    this.jdTT = utToTT(jd)
  },

  /** 한 프레임 진행 */
  advance(dtSeconds) {
    if (this.live) this.setJdUT(nowJdUT())
    else if (!this.paused && this.rate !== 0) {
      this.setJdUT(this.jdUT + (dtSeconds * this.rate) / SECONDS_PER_DAY)
    }
  },

  /** 조그 슬라이더에서 속도 변경 — 실시간 고정은 풀린다 */
  setRate(rate) {
    this.rate = rate
    this.live = false
    if (rate !== 0) this.paused = false
    publish()
  },

  /** 재생. 멈춤(속도 0) 상태였다면 1배속으로 시작한다 */
  play() {
    if (this.rate === 0) this.rate = 1
    this.paused = false
    this.live = false
    publish()
  },

  pause() {
    this.paused = true
    this.live = false
    publish()
  },

  togglePaused() {
    if (this.paused) this.play()
    else this.pause()
  },

  setPaused(paused) {
    this.paused = paused
    this.live = false
    publish()
  },

  /** 날짜만 지금으로 옮긴다. 속도와 재생 상태는 그대로 둔다. */
  goNow() {
    this.setJdUT(nowJdUT())
    this.live = false
    publish()
  },

  /** 태양시 고정: 즉시 지금으로 돌아와 실제 시계에 맞춰 흐른다 */
  lockRealtime() {
    this.setJdUT(nowJdUT())
    this.rate = 1
    this.paused = false
    this.live = true
    publish()
  },

  /** 특정 시각으로 이동. 기본값은 그 순간을 살펴보도록 일시정지. */
  jumpTo(jdUT, { pause = true } = {}) {
    this.setJdUT(jdUT)
    this.live = false
    this.paused = pause
    publish()
  },
}

// ── UI 구독 (useSyncExternalStore용 스냅숏) ──────────────────────────────

const listeners = new Set()
let snapshot = takeSnapshot()

function takeSnapshot() {
  return {
    jdUT: simClock.jdUT,
    rate: simClock.rate,
    paused: simClock.paused,
    live: simClock.live,
  }
}

/** 구독자에게 현재 상태를 알린다 */
export function publish() {
  snapshot = takeSnapshot()
  for (const listener of listeners) listener()
}

export function subscribeClock(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getClockSnapshot() {
  return snapshot
}

/** 마지막 알림에서 intervalMs가 지났으면 알린다 (프레임 루프에서 호출) */
let lastPublishMs = 0
export function publishThrottled(nowMs, intervalMs = 100) {
  if (nowMs - lastPublishMs < intervalMs) return
  lastPublishMs = nowMs
  publish()
}
