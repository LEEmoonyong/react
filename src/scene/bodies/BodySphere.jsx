import { useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import { BODIES } from '../../data/bodies.js'
import { bodyOrientations } from '../../sim/bodyOrientations.js'
import { bodyPositions } from '../../sim/bodyPositions.js'
import { sceneRadius } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'
import BodyAxes from './BodyAxes.jsx'
import { bodyPointerHandlers } from './bodyPointer.js'
import EarthSurface from './EarthSurface.jsx'
import Rings from './Rings.jsx'
import { PlainSphere, TexturedSphere } from './TexturedSphere.jsx'

// 행성·왜소행성 하나. 위치와 방향은 SimulationDriver가 계산한 값을 프레임마다 옮겨 쓴다.
export default function BodySphere({ id }) {
  const body = BODIES[id]
  const group = useRef(null)
  const scaleMode = useSimStore((state) => state.scaleMode)
  const showAxes = useSimStore((state) => state.showAxes)
  const radius = sceneRadius(body.radiusKm, scaleMode)

  useFrame(() => {
    const p = bodyPositions.get(id)
    if (!group.current) return
    if (p) group.current.position.set(p.x, p.y, p.z)
    group.current.quaternion.copy(bodyOrientations.get(id))
  }, -1)

  const fallback = <PlainSphere radius={radius} color={body.color} />

  let surface = fallback
  if (body.textures) surface = <EarthSurface radius={radius} textures={body.textures} />
  else if (body.texture) surface = <TexturedSphere radius={radius} file={body.texture} />

  return (
    <group ref={group} {...bodyPointerHandlers(id)}>
      <Suspense fallback={fallback}>{surface}</Suspense>
      {body.rings && (
        <Suspense fallback={null}>
          <Rings
            innerRadius={(radius * body.rings.innerKm) / body.radiusKm}
            outerRadius={(radius * body.rings.outerKm) / body.radiusKm}
            file={body.rings.texture}
          />
        </Suspense>
      )}
      {showAxes && <BodyAxes radius={radius} />}
    </group>
  )
}
