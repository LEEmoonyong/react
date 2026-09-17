import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { AdditiveBlending } from 'three'
import { cometTail } from '../../astro/cometTail.js'
import { heliocentricPosition } from '../../astro/ephemeris.js'
import { BODIES, BODY_IDS } from '../../data/bodies.js'
import { toScene } from '../../sim/scale.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'

// 혜성의 이온 꼬리(푸른색)와 먼지 꼬리(노란빛). 가산 혼합이라 끝으로 갈수록 색을 0으로 줄이면 사라진다.

const SEGMENTS = 32
const COMET_IDS = BODY_IDS.filter((id) => BODIES[id].tail)
const ION_COLOR = [0.45, 0.75, 1]
const DUST_COLOR = [1, 0.9, 0.65]
const EMPTY = Array.from({ length: SEGMENTS + 1 }, () => [0, 0, 0])
const fadeColors = (rgb) => EMPTY.map((_, i) => rgb.map((c) => c * (1 - i / SEGMENTS) ** 1.5))

function Tail({ id }) {
  const ion = useRef(null)
  const dust = useRef(null)
  const scratch = useRef({ now: {}, before: {}, flat: new Float32Array((SEGMENTS + 1) * 3), point: {} })

  useFrame(() => {
    if (!ion.current || !dust.current) return
    const { scaleMode } = useSimStore.getState()
    const s = scratch.current
    const now = heliocentricPosition(id, simClock.jdTT, s.now)
    const before = heliocentricPosition(id, simClock.jdTT - 1, s.before)
    const tail = cometTail(now, { x: now.x - before.x, y: now.y - before.y, z: now.z - before.z }, SEGMENTS)
    const visible = tail.strength > 0.01
    ion.current.visible = visible
    dust.current.visible = visible
    if (!visible) return

    for (const [line, points, opacity] of [
      [ion.current, tail.ion, 0.9],
      [dust.current, tail.dust, 0.7],
    ]) {
      points.forEach((p, i) => {
        toScene(p, scaleMode, s.point)
        s.flat[i * 3] = s.point.x
        s.flat[i * 3 + 1] = s.point.y
        s.flat[i * 3 + 2] = s.point.z
      })
      line.geometry.setPositions(s.flat)
      line.material.opacity = opacity * tail.strength
    }
  })

  const common = { points: EMPTY, transparent: true, depthWrite: false, blending: AdditiveBlending, frustumCulled: false }
  return (
    <>
      <Line ref={ion} {...common} vertexColors={fadeColors(ION_COLOR)} lineWidth={3} />
      <Line ref={dust} {...common} vertexColors={fadeColors(DUST_COLOR)} lineWidth={5} />
    </>
  )
}

export default function CometTails() {
  return COMET_IDS.map((id) => <Tail key={id} id={id} />)
}
