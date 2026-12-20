import { useMemo } from 'react'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import constellations from '../../data/sky/constellations.json'
import TextSprite from '../labels/TextSprite.jsx'
import { SKY_RADIUS, raDecToScene } from './skyMath.js'

const LINE_RADIUS = SKY_RADIUS * 0.998
const LABEL_RADIUS = SKY_RADIUS * 0.996
const LABEL_OPACITY = { 1: 0.85, 2: 0.65, 3: 0.5 }

// 88개 별자리 선을 한 번의 draw call로 그리고, 이름은 화면 크기가 일정한 글자로 붙인다.
export default function ConstellationLines({ showLabels = true, strength = 1 }) {
  const geometry = useMemo(() => {
    const vertices = []
    const a = {}
    const b = {}
    for (const { lines } of constellations) {
      for (const polyline of lines) {
        for (let i = 0; i < polyline.length - 1; i++) {
          raDecToScene(polyline[i][0], polyline[i][1], LINE_RADIUS, a)
          raDecToScene(polyline[i + 1][0], polyline[i + 1][1], LINE_RADIUS, b)
          vertices.push(a.x, a.y, a.z, b.x, b.y, b.z)
        }
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(vertices, 3))
    return g
  }, [])

  const labels = useMemo(
    () =>
      constellations.map(({ id, ko, rank, label: [ra, dec] }) => {
        const p = raDecToScene(ra, dec, LABEL_RADIUS)
        return { id, ko, rank, position: [p.x, p.y, p.z] }
      }),
    [],
  )

  return (
    <>
      <lineSegments geometry={geometry} renderOrder={-9} frustumCulled={false}>
        <lineBasicMaterial color="#3d7cc9" transparent opacity={0.38 * strength} depthWrite={false} />
      </lineSegments>
      {showLabels &&
        labels.map(({ id, ko, rank, position }) => (
          <TextSprite
            key={id}
            text={ko}
            position={position}
            height={0.018}
            color="#6f9fd0"
            opacity={(LABEL_OPACITY[rank] ?? 0.5) * strength}
            renderOrder={-8}
          />
        ))}
    </>
  )
}
