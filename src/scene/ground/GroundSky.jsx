import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, BackSide, CanvasTexture, Color, SRGBColorSpace } from 'three'
import { horizontalToScene } from '../../astro/observer.js'
import { BODIES } from '../../data/bodies.js'
import { SKY_OBJECT_IDS, groundState, skyLight } from '../../sim/groundState.js'
import { useSimStore } from '../../store/useSimStore.js'
import { useColorTexture } from '../bodies/textures.js'
import TextSprite from '../labels/TextSprite.jsx'
import { SKY_RADIUS } from '../sky/skyMath.js'

// 지표면에서 본 하늘: 대기(낮·노을), 땅(지평선 아래를 가림), 고도·방위 격자, 해·달·행성.
// 모두 카메라를 따라다니며, 거리 순서(뒤 → 앞)는 별 > 대기 > 해·달·행성 > 땅이다.
//   별(SkyDome) 50,000 · 대기 47,500 · 천체 42,500 · 땅 40,000

const R_ATMOSPHERE = SKY_RADIUS * 0.95
const R_OBJECTS = SKY_RADIUS * 0.85
const R_GRID = SKY_RADIUS * 0.84
const R_GROUND = SKY_RADIUS * 0.8
const DEG = Math.PI / 180

// 해·달은 실제 겉보기 지름(약 0.5°)이면 넓은 시야에서 너무 작아 2.5배로 그린다
const DISC_EXAGGERATION = 2.5

const scratch = {}

// ── 대기 ──────────────────────────────────────────────────────────────

const atmosphereVertex = `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vDirection;
void main() {
  vDirection = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`

const atmosphereFragment = `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uSunDirection;
uniform float uDay;
uniform float uTwilight;
varying vec3 vDirection;
void main() {
  vec3 dir = normalize(vDirection);
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 day = mix(vec3(0.62, 0.78, 0.95), vec3(0.16, 0.40, 0.84), pow(h, 0.5));
  float toward = max(dot(dir, uSunDirection), 0.0);
  float glow = pow(toward, 6.0) * (1.0 - h * 0.7);
  vec3 dusk = vec3(1.0, 0.52, 0.22) * glow + vec3(0.35, 0.28, 0.45) * (1.0 - h);
  vec3 color = day * uDay + dusk * uTwilight;
  float alpha = clamp(uDay * 0.97 + uTwilight * (0.25 * (1.0 - h) + 0.6 * glow), 0.0, 1.0);
  gl_FragColor = vec4(color, alpha);
  #include <logdepthbuf_fragment>
}
`

function Atmosphere() {
  const material = useRef(null)
  const uniforms = useMemo(
    () => ({ uSunDirection: { value: new Color(0, 1, 0) }, uDay: { value: 0 }, uTwilight: { value: 0 } }),
    [],
  )
  useFrame(() => {
    const u = material.current?.uniforms
    if (!u) return
    const { x, y, z } = groundState.sunDirection
    u.uSunDirection.value.setRGB(x, y, z) // vec3 자리에 Color를 써서 값만 넘긴다
    const { day, twilight } = skyLight(groundState.sunAltitude)
    u.uDay.value = day
    u.uTwilight.value = twilight
  })
  return (
    <mesh renderOrder={-5} frustumCulled={false}>
      <sphereGeometry args={[R_ATMOSPHERE, 48, 24]} />
      <shaderMaterial
        ref={material}
        vertexShader={atmosphereVertex}
        fragmentShader={atmosphereFragment}
        uniforms={uniforms}
        side={BackSide}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}

// ── 땅과 지평선 ───────────────────────────────────────────────────────

const NIGHT_GROUND = new Color('#06080a')
const DAY_GROUND = new Color('#34432e')

function Ground() {
  const material = useRef(null)
  useFrame(() => {
    if (!material.current) return
    material.current.color.copy(NIGHT_GROUND).lerp(DAY_GROUND, skyLight(groundState.sunAltitude).day)
  })
  const horizon = useMemo(() => {
    const points = []
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2
      points.push([Math.cos(a) * R_GRID, 0, Math.sin(a) * R_GRID])
    }
    return points
  }, [])
  return (
    <>
      {/* 아래 반구: θ가 π/2~π인 구 조각 */}
      <mesh frustumCulled={false}>
        <sphereGeometry args={[R_GROUND, 64, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshBasicMaterial ref={material} side={BackSide} />
      </mesh>
      <Line points={horizon} color="#8fb4d6" lineWidth={1.2} transparent opacity={0.6} depthWrite={false} />
    </>
  )
}

// ── 고도·방위 격자 ────────────────────────────────────────────────────

const CARDINALS = [
  ['북', 0, true],
  ['북동', 45, false],
  ['동', 90, true],
  ['남동', 135, false],
  ['남', 180, true],
  ['남서', 225, false],
  ['서', 270, true],
  ['북서', 315, false],
]

function HorizonGrid() {
  const lines = useMemo(() => {
    const result = []
    for (const altitude of [30, 60]) {
      const points = []
      for (let az = 0; az <= 360; az += 3) {
        const p = horizontalToScene(altitude, az)
        points.push([p.x * R_GRID, p.y * R_GRID, p.z * R_GRID])
      }
      result.push(points)
    }
    for (let az = 0; az < 360; az += 45) {
      const points = []
      for (let altitude = 0; altitude <= 90; altitude += 3) {
        const p = horizontalToScene(altitude, az)
        points.push([p.x * R_GRID, p.y * R_GRID, p.z * R_GRID])
      }
      result.push(points)
    }
    return result
  }, [])

  return (
    <>
      {lines.map((points, i) => (
        <Line key={i} points={points} color="#6f9cc4" lineWidth={1} transparent opacity={0.28} depthWrite={false} />
      ))}
      {CARDINALS.map(([name, azimuth, major]) => {
        const p = horizontalToScene(2, azimuth)
        return (
          <TextSprite
            key={name}
            text={name}
            position={[p.x * R_GRID, p.y * R_GRID, p.z * R_GRID]}
            height={major ? 0.032 : 0.022}
            color={major ? '#ffd27a' : '#b7cfe6'}
            renderOrder={2}
          />
        )
      })}
      {[30, 60].map((altitude) => {
        const p = horizontalToScene(altitude + 1, 180)
        return (
          <TextSprite key={altitude} text={`${altitude}°`} position={[p.x * R_GRID, p.y * R_GRID, p.z * R_GRID]} height={0.018} renderOrder={2} />
        )
      })}
    </>
  )
}

// ── 해·달·행성 ────────────────────────────────────────────────────────

let glowTexture = null
function getGlowTexture() {
  if (glowTexture) return glowTexture
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.18, 'rgba(255,255,255,0.95)')
  gradient.addColorStop(0.3, 'rgba(255,255,255,0.35)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  glowTexture = new CanvasTexture(canvas)
  glowTexture.colorSpace = SRGBColorSpace
  return glowTexture
}

const pointerHandlers = (id) => ({
  onClick: (event) => {
    if (event.delta > 4) return
    event.stopPropagation()
    useSimStore.getState().select(id)
  },
  onPointerOver: () => {
    document.body.style.cursor = 'pointer'
  },
  onPointerOut: () => {
    document.body.style.cursor = ''
  },
})

function Sun() {
  const sprite = useRef(null)
  // 겉보기 지름 0.53°에 빛 번짐을 더해 원판 크기의 약 6배로 그린다
  const size = 2 * R_OBJECTS * Math.tan(0.265 * DEG * DISC_EXAGGERATION) * 6
  useFrame(() => {
    if (!sprite.current) return
    const { altitude, azimuth } = groundState.horizontal.get('sun')
    horizontalToScene(altitude, azimuth, scratch)
    sprite.current.position.set(scratch.x * R_OBJECTS, scratch.y * R_OBJECTS, scratch.z * R_OBJECTS)
  })
  return (
    <sprite ref={sprite} scale={[size, size, 1]} renderOrder={-3} {...pointerHandlers('sun')}>
      <spriteMaterial map={getGlowTexture()} color={[2.4, 2.1, 1.6]} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
  )
}

const moonVertex = `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vUv = uv;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`
const moonFragment = `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uMap;
uniform vec3 uSunDirection;
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vec3 albedo = texture2D(uMap, vUv).rgb;
  float light = max(dot(normalize(vNormal), uSunDirection), 0.0);
  // 어두운 쪽도 지구빛으로 아주 조금 보인다
  gl_FragColor = vec4(albedo * (light * 1.35 + 0.03), 1.0);
  #include <logdepthbuf_fragment>
}
`

function MoonDisc() {
  const group = useRef(null)
  const material = useRef(null)
  const map = useColorTexture('moon.webp')
  const uniforms = useMemo(() => ({ uMap: { value: map }, uSunDirection: { value: new Color(0, 1, 0) } }), [map])
  const radius = R_OBJECTS * Math.tan(0.26 * DEG * DISC_EXAGGERATION)

  useFrame(({ camera }) => {
    if (!group.current || !material.current) return
    const { altitude, azimuth } = groundState.horizontal.get('moon')
    horizontalToScene(altitude, azimuth, scratch)
    group.current.position.set(scratch.x * R_OBJECTS, scratch.y * R_OBJECTS, scratch.z * R_OBJECTS)
    // 앞면(경도 0°, 로컬 +X)이 관측자를 향하게: lookAt은 +Z를 향하게 하므로 안쪽에서 −90° 돌린다
    group.current.lookAt(camera.position)
    const { x, y, z } = groundState.sunDirection
    material.current.uniforms.uSunDirection.value.setRGB(x, y, z)
  })

  return (
    <group ref={group} {...pointerHandlers('moon')}>
      <mesh rotation={[0, -Math.PI / 2, 0]} renderOrder={-3}>
        <sphereGeometry args={[radius, 48, 24]} />
        <shaderMaterial ref={material} vertexShader={moonVertex} fragmentShader={moonFragment} uniforms={uniforms} />
      </mesh>
    </group>
  )
}

const PLANET_IDS = SKY_OBJECT_IDS.filter((id) => id !== 'sun' && id !== 'moon')

function Planet({ id }) {
  const sprite = useRef(null)
  const label = useRef(null)
  const material = useRef(null)
  const color = useMemo(() => new Color(BODIES[id].color).multiplyScalar(1.6), [id])
  // 맨눈으로 밝게 보이는 행성은 크게, 천왕성·해왕성은 작게
  const size = { venus: 0.03, jupiter: 0.026, mars: 0.022, saturn: 0.022, mercury: 0.018 }[id] ?? 0.012

  useFrame(() => {
    if (!sprite.current || !label.current || !material.current) return
    const { altitude, azimuth } = groundState.horizontal.get(id)
    horizontalToScene(altitude, azimuth, scratch)
    sprite.current.position.set(scratch.x * R_OBJECTS, scratch.y * R_OBJECTS, scratch.z * R_OBJECTS)
    horizontalToScene(altitude + 1.4, azimuth, scratch)
    label.current.position.set(scratch.x * R_OBJECTS, scratch.y * R_OBJECTS, scratch.z * R_OBJECTS)
    // 낮에는 금성만 흐리게 남긴다
    const { day } = skyLight(groundState.sunAltitude)
    const visibility = id === 'venus' ? Math.max(1 - day, 0.35) : 1 - day
    material.current.opacity = visibility
    label.current.visible = visibility > 0.2
  })

  return (
    <>
      <sprite ref={sprite} scale={[size, size, 1]} renderOrder={-3} {...pointerHandlers(id)}>
        <spriteMaterial
          ref={material}
          map={getGlowTexture()}
          color={color}
          sizeAttenuation={false}
          transparent
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      <group ref={label}>
        <TextSprite text={BODIES[id].name} position={[0, 0, 0]} height={0.02} color="#e6d9b0" renderOrder={-2} />
      </group>
    </>
  )
}

export default function GroundSky() {
  const group = useRef(null)
  const showHorizonGrid = useSimStore((state) => state.showHorizonGrid)
  const showAtmosphere = useSimStore((state) => state.showAtmosphere)

  useFrame(({ camera }) => {
    group.current?.position.copy(camera.position)
  })

  useEffect(
    () => () => {
      document.body.style.cursor = ''
    },
    [],
  )

  return (
    <group ref={group}>
      {showAtmosphere && <Atmosphere />}
      <Ground />
      {showHorizonGrid && <HorizonGrid />}
      <Sun />
      <Suspense fallback={null}>
        <MoonDisc />
      </Suspense>
      {PLANET_IDS.map((id) => (
        <Planet key={id} id={id} />
      ))}
    </group>
  )
}
