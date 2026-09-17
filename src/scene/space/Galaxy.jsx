import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, NormalBlending, SRGBColorSpace, Vector2 } from 'three'
import { eclipticToScene } from '../../astro/frames.js'
import { KPC_AU, LOCAL_ARM, SPIRAL_ARMS, armRadius, galactocentricToEclipticAU, polarToGalactocentric } from '../../astro/galaxy.js'
import { generateGalaxy } from '../../sim/galaxyModel.js'
import { GALAXY_KEY, galaxyVisibility } from '../../sim/galaxyScene.js'
import { useSimStore } from '../../store/useSimStore.js'
import TextSprite from '../labels/TextSprite.jsx'
import fragmentShader from '../shaders/galaxy.frag.glsl?raw'
import vertexShader from '../shaders/galaxy.vert.glsl?raw'

// 우리 은하 개략 모형 (실제 스케일 전용). 태양에서 1,500광년 넘게 멀어지면 서서히 나타난다.
// 입자 위치는 실제 AU 씬 좌표. 입자 크기가 수천만 AU라 32비트 오차(수백 AU)는 보이지 않는다.

const DEG = Math.PI / 180
const LIGHT_OPACITY = 0.08
const DUST_OPACITY = 0.9
const LABEL_MIN_VISIBILITY = 0.25

const DEG_LABELS = [
  { arm: 'perseus', betaDeg: -28, text: '페르세우스 팔' },
  { arm: 'sagittariusCarina', betaDeg: 12, text: '궁수-용골 팔' },
  { arm: 'scutumCentaurus', betaDeg: 36, text: '방패-남십자 팔' },
  { arm: 'normaOuter', betaDeg: -110, text: '노르마 팔' },
  { arm: 'normaOuter', betaDeg: -370, text: '바깥 팔' },
]

let cachedModel = null
function sceneModel() {
  if (cachedModel) return cachedModel
  const { light, dust } = generateGalaxy()
  const toGeometry = (part) => {
    const n = part.sizes.length
    const positions = new Float32Array(n * 3)
    const sizes = new Float32Array(n)
    const p = {}
    for (let i = 0; i < n; i++) {
      p.x = part.positions[i * 3]
      p.y = part.positions[i * 3 + 1]
      p.z = part.positions[i * 3 + 2]
      eclipticToScene(galactocentricToEclipticAU(p, p), p)
      positions[i * 3] = p.x
      positions[i * 3 + 1] = p.y
      positions[i * 3 + 2] = p.z
      sizes[i] = part.sizes[i] * KPC_AU
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(positions, 3))
    g.setAttribute('aColor', new BufferAttribute(part.colors, 3))
    g.setAttribute('aSize', new BufferAttribute(sizes, 1))
    g.setAttribute('aAlpha', new BufferAttribute(part.alphas, 1))
    return g
  }
  cachedModel = { light: toGeometry(light), dust: toGeometry(dust) }
  return cachedModel
}

/** 은하 중심 좌표(kpc) → 씬 좌표 배열 */
function scenePoint(galactocentric) {
  const p = eclipticToScene(galactocentricToEclipticAU(galactocentric))
  return [p.x, p.y, p.z]
}

let ringTexture = null
function getRingTexture() {
  if (ringTexture) return ringTexture
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  context.strokeStyle = 'rgba(255, 214, 120, 1)'
  context.lineWidth = 7
  context.beginPath()
  context.arc(size / 2, size / 2, size / 2 - 8, 0, Math.PI * 2)
  context.stroke()
  context.fillStyle = 'rgba(255, 240, 200, 1)'
  context.beginPath()
  context.arc(size / 2, size / 2, 9, 0, Math.PI * 2)
  context.fill()
  ringTexture = new CanvasTexture(canvas)
  ringTexture.colorSpace = SRGBColorSpace
  return ringTexture
}

const drawingSize = new Vector2()

function Clouds({ geometry, opacity, blending, renderOrder, minSize }) {
  const material = useRef(null)
  const uniforms = useMemo(
    () => ({
      uProjScale: { value: 1 },
      uOpacity: { value: 0 },
      uMinSize: { value: minSize },
      uMaxSize: { value: 40 },
    }),
    [minSize],
  )

  useFrame(({ camera, gl }) => {
    const u = material.current?.uniforms
    if (!u) return
    gl.getDrawingBufferSize(drawingSize)
    u.uProjScale.value = drawingSize.y / (2 * Math.tan((camera.fov * DEG) / 2))
    u.uOpacity.value = opacity * galaxyVisibility(camera.position.length())
  })

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={renderOrder}>
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={blending}
      />
    </points>
  )
}

const selectOnClick = (id) => (event) => {
  if (event.delta > 4) return
  event.stopPropagation()
  useSimStore.getState().select(id)
}

/** 이름표·태양 표시: 은하가 충분히 보일 때만 */
function GalaxyLabels() {
  const group = useRef(null)
  const sunText = useRef(null)
  const labels = useMemo(() => {
    const arms = Object.fromEntries([...SPIRAL_ARMS, LOCAL_ARM].map((arm) => [arm.id, arm]))
    const armLabels = DEG_LABELS.map(({ arm, betaDeg, text }) => ({
      text,
      position: scenePoint(polarToGalactocentric(armRadius(arms[arm], betaDeg * DEG), betaDeg * DEG)),
    }))
    return {
      arms: armLabels,
      local: scenePoint(polarToGalactocentric(armRadius(LOCAL_ARM, -30 * DEG), -30 * DEG)),
      center: scenePoint({ x: 0, y: 0, z: 0 }),
    }
  }, [])

  useFrame(({ camera }) => {
    if (group.current) group.current.visible = galaxyVisibility(camera.position.length()) > LABEL_MIN_VISIBILITY
    // 태양 표시 글자는 동그라미 아래에 둔다 (오른쪽에는 천체 이름표 "태양"이 붙는다)
    sunText.current?.children[0]?.center.set(0.5, 2.2)
  })

  return (
    <group ref={group}>
      <group position={labels.center} onClick={selectOnClick(GALAXY_KEY)}>
        <TextSprite text="  궁수자리 A* · 은하 중심" position={[0, 0, 0]} height={0.02} color="#ffd7a0" shadow renderOrder={5} />
      </group>
      {labels.arms.map(({ text, position }) => (
        <TextSprite key={text} text={text} position={position} height={0.018} color="#a9c4ff" opacity={0.85} shadow />
      ))}
      <TextSprite text="오리온 팔" position={labels.local} height={0.015} color="#a9c4ff" opacity={0.75} shadow />
      <group onClick={selectOnClick('sun')}>
        <sprite scale={[0.028, 0.028, 1]} renderOrder={5}>
          <spriteMaterial map={getRingTexture()} sizeAttenuation={false} transparent depthWrite={false} depthTest={false} />
        </sprite>
        <group ref={sunText}>
          <TextSprite text="우리는 여기" position={[0, 0, 0]} height={0.02} color="#ffe39a" renderOrder={5} shadow />
        </group>
      </group>
    </group>
  )
}

export default function Galaxy() {
  // 도형은 한 번 만들어 앱이 끝날 때까지 다시 쓴다 (켜고 끌 때마다 18만 개를 새로 만들지 않도록)
  const model = useMemo(() => sceneModel(), [])

  return (
    <>
      <Clouds geometry={model.light} opacity={LIGHT_OPACITY} blending={AdditiveBlending} renderOrder={-4} minSize={1.5} />
      <Clouds geometry={model.dust} opacity={DUST_OPACITY} blending={NormalBlending} renderOrder={-3} minSize={1.5} />
      <GalaxyLabels />
    </>
  )
}
