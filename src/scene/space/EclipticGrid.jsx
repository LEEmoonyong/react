import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, Vector3 } from 'three'
import { GALAXY_FADE_START_AU } from '../../sim/galaxyScene.js'
import { useSimStore } from '../../store/useSimStore.js'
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
      uOpacity: { value: 0.3 },
    }),
    [],
  )

  useFrame(({ camera }) => {
    const { x, y, z } = camera.position
    // 은하 모형을 볼 만큼 멀리 나가면 태양계 황도면 격자는 뜻이 없고 화면만 가린다
    if (mesh.current) mesh.current.visible = useSimStore.getState().scaleMode !== 'real' || camera.position.length() < GALAXY_FADE_START_AU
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
