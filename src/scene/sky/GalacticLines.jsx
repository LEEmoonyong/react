import { Line } from '@react-three/drei'
import { useMemo } from 'react'
import { galacticDirectionScene } from '../../sim/galaxyScene.js'
import TextSprite from '../labels/TextSprite.jsx'
import { SKY_RADIUS } from './skyMath.js'

// 은하 좌표: 은하 적도(은하면이 하늘에 그리는 선), 은위 ±30° 선, 은하 중심·반중심·은하 극.
// 은하수 띠가 은하 적도를 따라 흐르고, 은하 중심 쪽(궁수자리)이 가장 두껍고 밝다.

const RADIUS = SKY_RADIUS * 0.996
const SEGMENTS = 360
const COLOR = '#c58be6'

const toArray = (lDeg, bDeg, radius = RADIUS) => {
  const p = galacticDirectionScene(lDeg, bDeg)
  return [p.x * radius, p.y * radius, p.z * radius]
}

const circle = (bDeg) => Array.from({ length: SEGMENTS + 1 }, (_, i) => toArray((i / SEGMENTS) * 360, bDeg))

export default function GalacticLines() {
  const { equator, north30, south30, center, marks } = useMemo(
    () => ({
      equator: circle(0),
      north30: circle(30),
      south30: circle(-30),
      // 은하 중심 표시: 작은 원
      center: Array.from({ length: 49 }, (_, i) => {
        const t = (i / 48) * 2 * Math.PI
        return toArray(2 * Math.cos(t), 2 * Math.sin(t))
      }),
      marks: [
        { text: '은하 중심 (궁수자리 A*)', position: toArray(0, 3), color: '#ffd7a0' },
        { text: '은하 반중심', position: toArray(180, 2) },
        { text: '은경 90°', position: toArray(90, 1.5) },
        { text: '은경 270°', position: toArray(270, 1.5) },
        { text: '은하 적도', position: toArray(45, 1.5) },
        { text: '은하 북극', position: toArray(0, 90) },
        { text: '은하 남극', position: toArray(0, -90) },
      ],
    }),
    [],
  )

  return (
    <>
      <Line points={equator} color={COLOR} lineWidth={1.2} transparent opacity={0.55} depthWrite={false} renderOrder={-9} />
      <Line points={north30} color={COLOR} lineWidth={1} transparent opacity={0.2} depthWrite={false} renderOrder={-9} dashed dashSize={600} gapSize={400} />
      <Line points={south30} color={COLOR} lineWidth={1} transparent opacity={0.2} depthWrite={false} renderOrder={-9} dashed dashSize={600} gapSize={400} />
      <Line points={center} color="#ffd7a0" lineWidth={1.5} transparent opacity={0.8} depthWrite={false} renderOrder={-9} />
      {marks.map(({ text, position, color }) => (
        <TextSprite key={text} text={text} position={position} height={0.018} color={color ?? COLOR} opacity={0.85} renderOrder={-8} />
      ))}
    </>
  )
}
