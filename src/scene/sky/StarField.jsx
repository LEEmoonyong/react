import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry } from 'three'
import starData from '../../data/sky/stars.json'
import fragmentShader from '../shaders/stars.frag.glsl?raw'
import vertexShader from '../shaders/stars.vert.glsl?raw'
import { SKY_RADIUS, bvToRgb, magnitudeToAlpha, magnitudeToSize, raDecToScene } from './skyMath.js'

// 6등급까지의 별 약 5천 개를 한 번의 draw call로 그린다.
// excludeHips에 든 별(근처 항성으로 3D 위치에 따로 그리는 별)은 빼서 두 번 그리지 않는다.
export default function StarField({ excludeHips = null }) {
  const pixelRatio = useThree((state) => state.viewport.dpr)

  const geometry = useMemo(() => {
    const stars = excludeHips ? starData.stars.filter(([hip]) => !excludeHips.has(hip)) : starData.stars
    const positions = new Float32Array(stars.length * 3)
    const colors = new Float32Array(stars.length * 3)
    const sizes = new Float32Array(stars.length)
    const brightness = new Float32Array(stars.length)
    const p = {}
    stars.forEach(([, ra, dec, mag, bv], i) => {
      raDecToScene(ra, dec, SKY_RADIUS, p)
      positions.set([p.x, p.y, p.z], i * 3)
      colors.set(bvToRgb(bv), i * 3)
      sizes[i] = magnitudeToSize(mag)
      brightness[i] = magnitudeToAlpha(mag)
    })
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(positions, 3))
    g.setAttribute('starColor', new BufferAttribute(colors, 3))
    g.setAttribute('size', new BufferAttribute(sizes, 1))
    g.setAttribute('brightness', new BufferAttribute(brightness, 1))
    return g
  }, [excludeHips])

  useEffect(() => () => geometry.dispose(), [geometry])

  const uniforms = useMemo(() => ({ uPixelRatio: { value: pixelRatio } }), [pixelRatio])

  return (
    <points geometry={geometry} renderOrder={-10} frustumCulled={false}>
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  )
}
