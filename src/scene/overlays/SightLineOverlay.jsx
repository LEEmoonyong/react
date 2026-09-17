import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferGeometry, Float32BufferAttribute, Line, LineBasicMaterial } from 'three'
import { bodyPositions } from '../../sim/bodyPositions.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { countUntil, sightlineTrail, skyRadius } from './sightline.js'

// 역행 투어의 시선 오버레이: 지구를 중심으로 한 하늘 원, 지금 시선, 지금까지의 자취.
// 자취는 투어 기간 전체를 미리 계산해 두고 현재 시각까지만 그린다 (시간을 되돌려도 맞는다).

const RING_SEGMENTS = 128
const SIGHT_COLOR = '#ffd54a'

function makeLine(positions, color, opacity) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const material = new LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
  return new Line(geometry, material)
}

function SightLine({ overlay }) {
  const scaleMode = useSimStore((state) => state.scaleMode)
  const group = useRef(null)

  const objects = useMemo(() => {
    const { jds, positions } = sightlineTrail(overlay, scaleMode)
    const radius = skyRadius(scaleMode)
    const ringPositions = new Float32Array((RING_SEGMENTS + 1) * 3)
    for (let i = 0; i <= RING_SEGMENTS; i++) {
      const a = (i / RING_SEGMENTS) * Math.PI * 2
      ringPositions[i * 3] = Math.cos(a) * radius
      ringPositions[i * 3 + 2] = Math.sin(a) * radius
    }
    return {
      jds,
      trail: makeLine(positions, SIGHT_COLOR, 0.95),
      ring: makeLine(ringPositions, '#8aa4c0', 0.4),
      ray: makeLine(new Float32Array(6), SIGHT_COLOR, 0.8),
    }
  }, [overlay, scaleMode])

  const { trail, ring, ray } = objects
  // 프레임마다 고치는 객체는 ref로 넘긴다 (렌더 중에 만든 값을 직접 바꾸지 않도록)
  const live = useRef(null)
  useEffect(() => {
    live.current = objects
    return () => {
      for (const line of [objects.trail, objects.ring, objects.ray]) {
        line.geometry.dispose()
        line.material.dispose()
      }
    }
  }, [objects])

  useFrame(() => {
    const from = bodyPositions.get(overlay.from)
    const to = bodyPositions.get(overlay.to)
    if (!group.current || !live.current) return
    const { trail: trailLine, ray: rayLine, jds } = live.current
    group.current.position.set(from.x, from.y, from.z)

    trailLine.geometry.setDrawRange(0, countUntil(jds, simClock.jdUT))

    // 지금 시선: 지구에서 화성을 지나 하늘 원까지
    const radius = skyRadius(useSimStore.getState().scaleMode)
    const dx = to.x - from.x
    const dy = to.y - from.y
    const dz = to.z - from.z
    const length = Math.hypot(dx, dy, dz) || 1
    const position = rayLine.geometry.attributes.position
    position.setXYZ(1, (dx / length) * radius, (dy / length) * radius, (dz / length) * radius)
    position.needsUpdate = true
  })

  return (
    <group ref={group}>
      <primitive object={ring} />
      <primitive object={trail} />
      <primitive object={ray} />
    </group>
  )
}

export default function Overlays() {
  const overlay = useSimStore((state) => state.overlay)
  if (overlay?.type === 'sightline') return <SightLine overlay={overlay} />
  return null
}
