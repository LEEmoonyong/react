import { useMemo } from 'react'
import { AdditiveBlending, Color, Vector3 } from 'three'
import atmosphereFragment from '../shaders/atmosphere.frag.glsl?raw'
import earthFragment from '../shaders/earth.frag.glsl?raw'
import surfaceVertex from '../shaders/surface.vert.glsl?raw'
import { useColorTexture, useDataTexture } from './textures.js'

const SUN_POSITION = new Vector3(0, 0, 0) // 태양은 늘 원점

// 지구: 낮·밤·바다 반사를 합성하는 표면, 구름층, 대기 테두리 빛.
export default function EarthSurface({ radius, textures }) {
  const day = useColorTexture(textures.day)
  const night = useColorTexture(textures.night)
  const specular = useDataTexture(textures.specular)
  const clouds = useDataTexture(textures.clouds)

  const surfaceUniforms = useMemo(
    () => ({
      uDay: { value: day },
      uNight: { value: night },
      uSpecular: { value: specular },
      uSunPosition: { value: SUN_POSITION },
      uAmbient: { value: 0.025 },
      uSunIntensity: { value: 1 },
    }),
    [day, night, specular],
  )

  const atmosphereUniforms = useMemo(
    () => ({
      uSunPosition: { value: SUN_POSITION },
      uColor: { value: new Color('#6fb0ff') },
      uStrength: { value: 1.1 },
    }),
    [],
  )

  return (
    <>
      <mesh>
        <sphereGeometry args={[radius, 96, 48]} />
        <shaderMaterial vertexShader={surfaceVertex} fragmentShader={earthFragment} uniforms={surfaceUniforms} />
      </mesh>
      <mesh>
        <sphereGeometry args={[radius * 1.008, 96, 48]} />
        <meshStandardMaterial
          color="#ffffff"
          alphaMap={clouds}
          transparent
          depthWrite={false}
          roughness={1}
          metalness={0}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[radius * 1.03, 96, 48]} />
        <shaderMaterial
          vertexShader={surfaceVertex}
          fragmentShader={atmosphereFragment}
          uniforms={atmosphereUniforms}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
    </>
  )
}
