import { Html, Line } from '@react-three/drei'
import { useMemo } from 'react'
import { HELIOSPHERE_BOUNDARIES, NOSE_DIRECTION, boundaryDistance, boundaryLoops } from '../../astro/heliosphere.js'
import { toScene } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'

// 태양권 경계 개략도: 말단 충격파와 태양권계면을 황도면·앞쪽 자오면의 고리로 그리고, 앞쪽에 이름을 붙인다.

const COLORS = { terminationShock: '#6fb3d9', heliopause: '#b58be0' }

export default function Heliosphere() {
  const scaleMode = useSimStore((state) => state.scaleMode)

  const shells = useMemo(
    () =>
      HELIOSPHERE_BOUNDARIES.map((boundary) => {
        const loops = boundaryLoops(boundary.noseAU).map((loop) =>
          loop.map((p) => {
            const s = toScene(p, scaleMode)
            return [s.x, s.y, s.z]
          }),
        )
        const r = boundaryDistance(boundary.noseAU, NOSE_DIRECTION)
        const nose = toScene({ x: NOSE_DIRECTION.x * r, y: NOSE_DIRECTION.y * r, z: NOSE_DIRECTION.z * r }, scaleMode)
        return { ...boundary, loops, nose: [nose.x, nose.y, nose.z] }
      }),
    [scaleMode],
  )

  return shells.map((shell) => (
    <group key={shell.id}>
      {shell.loops.map((points, i) => (
        <Line key={i} points={points} color={COLORS[shell.id]} lineWidth={1} transparent opacity={0.45} dashed dashSize={2} gapSize={1.5} depthWrite={false} />
      ))}
      <Html position={shell.nose} center zIndexRange={[0, 0]} style={{ pointerEvents: 'none' }}>
        <span className="heliosphere-label" style={{ color: COLORS[shell.id] }}>
          {shell.name} (개략도)
        </span>
      </Html>
    </group>
  ))
}
