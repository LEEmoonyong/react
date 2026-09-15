import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, Vector3 } from 'three'
import fragmentShader from '../shaders/grid.frag.glsl?raw'
import vertexShader from '../shaders/grid.vert.glsl?raw'

// 황도면 무한 그리드. 판을 카메라 아래로 옮기고 크기를 높이에 맞춰 바꾼다.
export default function EclipticGrid() {
  const mesh = useRef(null)
  const material = useRef(null)
  const uniforms = useMemo(
    () => ({
      uCamera: { value: new Vector3() },
      uColor: { value: new Color('#3a6a99') },
      uOpacity: { value: 0.55 },
    }),
    [],
  )

  useFrame(({ camera }) => {
    const { x, y, z } = camera.position
    material.current?.uniforms.uCamera.value.copy(camera.position)
    const size = Math.max(Math.abs(y) * 16, camera.position.length() * 2, 1)
    mesh.current?.position.set(x, 0, z)
    mesh.current?.scale.set(size, size, 1)
  })

  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-5} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}
