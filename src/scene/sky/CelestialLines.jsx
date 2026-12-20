import { Line } from '@react-three/drei'
import { useMemo } from 'react'
import { eclipticToScene } from '../../astro/frames.js'
import TextSprite from '../labels/TextSprite.jsx'
import { SKY_RADIUS, raDecToScene } from './skyMath.js'

const RADIUS = SKY_RADIUS * 0.997
const SEGMENTS = 360

// 황도(행성이 지나는 길)와 천구 적도. 두 선이 23.44도 기울어진 것이 계절의 원인이다.
export default function CelestialLines({ strength = 1 }) {
  const { ecliptic, equator, eclipticLabel, equatorLabel } = useMemo(() => {
    const eclipticPoints = []
    const equatorPoints = []
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = (i / SEGMENTS) * 2 * Math.PI
      const e = eclipticToScene({ x: Math.cos(t) * RADIUS, y: Math.sin(t) * RADIUS, z: 0 })
      eclipticPoints.push([e.x, e.y, e.z])
      const q = raDecToScene((i / SEGMENTS) * 360, 0, RADIUS)
      equatorPoints.push([q.x, q.y, q.z])
    }
    const el = eclipticToScene({ x: 0, y: RADIUS, z: 0 }) // 황경 90도
    const ql = raDecToScene(270, 0, RADIUS) // 적경 270도: 황도에서 가장 먼 쪽
    return {
      ecliptic: eclipticPoints,
      equator: equatorPoints,
      eclipticLabel: [el.x, el.y + RADIUS * 0.012, el.z],
      equatorLabel: [ql.x, ql.y + RADIUS * 0.012, ql.z],
    }
  }, [])

  return (
    <>
      <Line points={ecliptic} color="#c9a24a" lineWidth={1} transparent opacity={0.45 * strength} depthWrite={false} renderOrder={-9} />
      <Line points={equator} color="#4f86b8" lineWidth={1} transparent opacity={0.35 * strength} depthWrite={false} renderOrder={-9} />
      <TextSprite text="황도" position={eclipticLabel} height={0.018} color="#c9a24a" opacity={0.8 * strength} renderOrder={-8} />
      <TextSprite text="천구 적도" position={equatorLabel} height={0.018} color="#6f9fd0" opacity={0.7 * strength} renderOrder={-8} />
    </>
  )
}
