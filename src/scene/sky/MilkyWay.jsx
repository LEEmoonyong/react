import { useMemo } from 'react'
import { AdditiveBlending, BackSide } from 'three'
import fragmentShader from '../shaders/milkyWay.frag.glsl?raw'
import vertexShader from '../shaders/sky.vert.glsl?raw'
import { SKY_RADIUS, galacticBasis } from './skyMath.js'

export default function MilkyWay({ intensity = 0.16 }) {
  const uniforms = useMemo(() => {
    const { north, center, east } = galacticBasis()
    return {
      uGalNorth: { value: [north.x, north.y, north.z] },
      uGalCenter: { value: [center.x, center.y, center.z] },
      uGalEast: { value: [east.x, east.y, east.z] },
      uIntensity: { value: intensity },
    }
  }, [intensity])

  return (
    <mesh renderOrder={-11} frustumCulled={false}>
      <sphereGeometry args={[SKY_RADIUS * 1.02, 64, 32]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        side={BackSide}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </mesh>
  )
}
