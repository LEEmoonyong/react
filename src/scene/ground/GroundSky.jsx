import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BackSide,
  CanvasTexture,
  Color,
  CustomBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { horizontalToScene } from '../../astro/observer.js'
import { BODIES } from '../../data/bodies.js'
import { SKY_OBJECT_IDS, groundState, skyLight, sunlightColor, twilightExposure } from '../../sim/groundState.js'
import { useSimStore } from '../../store/useSimStore.js'
import { useColorTexture } from '../bodies/textures.js'
import TextSprite from '../labels/TextSprite.jsx'
import groundSkyFragment from '../shaders/groundSky.frag.glsl?raw'
import groundSkyVertex from '../shaders/groundSky.vert.glsl?raw'
import landscapeFragment from '../shaders/landscape.frag.glsl?raw'
import landscapeVertex from '../shaders/landscape.vert.glsl?raw'
import scatterChunk from '../shaders/skyScatter.glsl?raw'
import { SKY_RADIUS } from '../sky/skyMath.js'

// 지표면에서 본 하늘: 대기(낮·노을·달빛), 풍경(산·숲·들판), 고도·방위 격자, 해·달·행성.
// 모두 카메라를 따라다니며, 거리 순서(뒤 → 앞)는 별 > 대기 > 해·달·행성 > 풍경이다.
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

const skyUniforms = () => ({
  uSunDirection: { value: new Vector3(0, 1, 0) },
  uMoonDirection: { value: new Vector3(0, -1, 0) },
  uMoonLight: { value: 0 },
  uExposure: { value: 1 },
  uTwilight: { value: 0 },
})

function updateSkyUniforms(u) {
  u.uSunDirection.value.copy(groundState.sunDirection)
  u.uMoonDirection.value.copy(groundState.moonDirection)
  u.uMoonLight.value = groundState.moonLight
  u.uExposure.value = twilightExposure(groundState.sunAltitude)
  u.uTwilight.value = skyLight(groundState.sunAltitude).twilight
}

const withScatter = (shader, stage) => `
#include <common>
#include <logdepthbuf_pars_${stage}>
${scatterChunk}
${shader}`

const atmosphereVertex = withScatter(groundSkyVertex, 'vertex')
const atmosphereFragment = withScatter(groundSkyFragment, 'fragment')

function Atmosphere() {
  const material = useRef(null)
  const uniforms = useMemo(() => ({ ...skyUniforms(), uDay: { value: 0 } }), [])
  useFrame(() => {
    const u = material.current?.uniforms
    if (!u) return
    updateSkyUniforms(u)
    u.uDay.value = skyLight(groundState.sunAltitude).day
  })
  return (
    <mesh renderOrder={-5} frustumCulled={false}>
      <sphereGeometry args={[R_ATMOSPHERE, 128, 128]} />
      {/* 하늘빛을 더하고, 뒤의 별은 알파만큼 가린다 */}
      <shaderMaterial
        ref={material}
        vertexShader={atmosphereVertex}
        fragmentShader={atmosphereFragment}
        uniforms={uniforms}
        side={BackSide}
        transparent
        blending={CustomBlending}
        blendSrc={OneFactor}
        blendDst={OneMinusSrcAlphaFactor}
        depthWrite={false}
      />
    </mesh>
  )
}

// ── 풍경 ──────────────────────────────────────────────────────────────

const landscapeVert = withScatter(landscapeVertex, 'vertex')
const landscapeFrag = `
#include <common>
#include <logdepthbuf_pars_fragment>
${landscapeFragment}`

// 하늘에서 내려오는 빛 (선형 RGB)
const DAY_AMBIENT = [0.42, 0.5, 0.62]
const TWILIGHT_AMBIENT = [0.06, 0.08, 0.14]
const MOON_AMBIENT = [0.035, 0.05, 0.085]
const NIGHT_AMBIENT = [0.008, 0.011, 0.018]

// 산과 숲, 들판. 하늘의 천체를 가리도록 해·달·행성 다음에 그린다.
// 끄면 평평한 지평선만 남아 뜨고 지는 순간을 정확히 볼 수 있다.
function Landscape() {
  const material = useRef(null)
  const showLandscape = useSimStore((state) => state.showLandscape)
  const polar = useSimStore((state) => Math.abs(state.observerSite.latitude) > 70)
  const uniforms = useMemo(
    () => ({
      ...skyUniforms(),
      uSunColor: { value: new Vector3() },
      uAmbient: { value: new Vector3() },
      uRelief: { value: 1 },
      uSnow: { value: 0 },
    }),
    [],
  )
  useFrame(() => {
    const u = material.current?.uniforms
    if (!u) return
    updateSkyUniforms(u)
    const { day, twilight } = skyLight(groundState.sunAltitude)
    // skyLight의 day는 박명부터 오르므로, 땅은 제곱해 하늘보다 늦게 밝아지게 한다
    const ambient = [0, 1, 2].map(
      (i) =>
        NIGHT_AMBIENT[i] + MOON_AMBIENT[i] * groundState.moonLight + TWILIGHT_AMBIENT[i] * twilight + DAY_AMBIENT[i] * day * day,
    )
    u.uAmbient.value.fromArray(ambient)
    u.uSunColor.value.fromArray(sunlightColor(groundState.sunAltitude)).multiplyScalar(2.2)
    u.uRelief.value = showLandscape && !polar ? 1 : 0
    u.uSnow.value = polar ? 1 : 0
  })
  return (
    <mesh renderOrder={-1} frustumCulled={false}>
      {/* 고도 10도 아래만 덮는 구 조각 */}
      <sphereGeometry args={[R_GROUND, 128, 48, 0, Math.PI * 2, 80 * DEG, 100 * DEG]} />
      <shaderMaterial
        ref={material}
        vertexShader={landscapeVert}
        fragmentShader={landscapeFrag}
        uniforms={uniforms}
        side={BackSide}
        transparent
        depthWrite={false}
      />
    </mesh>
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
      {[30, 60].map((altitude) => {
        const p = horizontalToScene(altitude + 1, 180)
        return (
          <TextSprite key={altitude} text={`${altitude}°`} position={[p.x * R_GRID, p.y * R_GRID, p.z * R_GRID]} height={0.018} renderOrder={2} />
        )
      })}
    </>
  )
}

// 방위 글자는 격자를 꺼도 남긴다
function Cardinals() {
  return (
    <>
      {CARDINALS.map(([name, azimuth, major]) => {
        const p = horizontalToScene(5.5, azimuth)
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
    </>
  )
}

// ── 해·달·행성 ────────────────────────────────────────────────────────

// 가운데에서 밖으로 [거리, 불투명도]
const GLOW_STOPS = {
  sun: [[0, 1], [0.15, 1], [0.2, 0.5], [0.35, 0.16], [0.65, 0.04], [1, 0]],
  halo: [[0, 0.5], [0.12, 0.32], [0.3, 0.12], [0.6, 0.03], [1, 0]],
  planet: [[0, 1], [0.1, 1], [0.2, 0.42], [0.4, 0.1], [0.7, 0.02], [1, 0]],
}
const glowTextures = {}
function getGlowTexture(kind) {
  if (glowTextures[kind]) return glowTextures[kind]
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  for (const [at, alpha] of GLOW_STOPS[kind]) gradient.addColorStop(at, `rgba(255,255,255,${alpha})`)
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  glowTextures[kind] = new CanvasTexture(canvas)
  glowTextures[kind].colorSpace = SRGBColorSpace
  return glowTextures[kind]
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
  const material = useRef(null)
  // 겉보기 지름 0.53°에 빛 번짐을 더해 원판 크기의 약 6배로 그린다
  const size = 2 * R_OBJECTS * Math.tan(0.265 * DEG * DISC_EXAGGERATION) * 6
  useFrame(() => {
    if (!sprite.current) return
    const { altitude, azimuth } = groundState.horizontal.get('sun')
    horizontalToScene(altitude, azimuth, scratch)
    sprite.current.position.set(scratch.x * R_OBJECTS, scratch.y * R_OBJECTS, scratch.z * R_OBJECTS)
    // 지평선 가까이에서는 붉고 덜 눈부시다
    const [r, g, b] = sunlightColor(Math.max(altitude, 1))
    material.current?.color.setRGB(0.5 + 2.6 * r, 0.12 + 2.6 * g, 0.03 + 2.5 * b)
  })
  return (
    <sprite ref={sprite} scale={[size, size, 1]} renderOrder={-3} {...pointerHandlers('sun')}>
      <spriteMaterial ref={material} map={getGlowTexture('sun')} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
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
uniform float uDay;
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vec3 albedo = texture2D(uMap, vUv).rgb;
  float light = max(dot(normalize(vNormal), uSunDirection), 0.0);
  // 달 표면은 가장자리까지 고르게 밝다. 어두운 쪽도 지구빛으로 아주 조금 보인다
  light = pow(light, 0.6);
  vec3 night = albedo * (light * 1.7 + 0.02);
  // 낮에는 달 앞의 푸른 공기가 어두운 쪽을 덮으므로, 밝은 쪽만 하늘에 더해진다
  gl_FragColor = vec4(mix(night, albedo * light * 0.5, uDay), 1.0 - uDay);
  #include <logdepthbuf_fragment>
}
`

function MoonDisc() {
  const group = useRef(null)
  const material = useRef(null)
  const halo = useRef(null)
  const showAtmosphere = useSimStore((state) => state.showAtmosphere)
  const map = useColorTexture('moon.webp')
  const uniforms = useMemo(() => ({ uMap: { value: map }, uSunDirection: { value: new Vector3(0, 1, 0) }, uDay: { value: 0 } }), [map])
  const radius = R_OBJECTS * Math.tan(0.26 * DEG * DISC_EXAGGERATION)

  useFrame(({ camera }) => {
    if (!group.current || !material.current) return
    const { altitude, azimuth } = groundState.horizontal.get('moon')
    horizontalToScene(altitude, azimuth, scratch)
    group.current.position.set(scratch.x * R_OBJECTS, scratch.y * R_OBJECTS, scratch.z * R_OBJECTS)
    // 앞면(경도 0°, 로컬 +X)이 관측자를 향하게: lookAt은 +Z를 향하게 하므로 안쪽에서 −90° 돌린다
    group.current.lookAt(camera.position)
    const u = material.current.uniforms
    u.uSunDirection.value.copy(groundState.sunDirection)
    u.uDay.value = showAtmosphere ? skyLight(groundState.sunAltitude).day : 0
    if (halo.current) halo.current.opacity = groundState.moonLight * 0.5 * (1 - u.uDay.value)
  })

  return (
    <group ref={group} {...pointerHandlers('moon')}>
      <mesh rotation={[0, -Math.PI / 2, 0]} renderOrder={-3}>
        <sphereGeometry args={[radius, 48, 24]} />
        <shaderMaterial
          ref={material}
          vertexShader={moonVertex}
          fragmentShader={moonFragment}
          uniforms={uniforms}
          transparent
          blending={CustomBlending}
          blendSrc={OneFactor}
          blendDst={OneMinusSrcAlphaFactor}
          depthWrite={false}
        />
      </mesh>
      {/* 공기에 번진 달빛. 누르기 판정에서는 뺀다 */}
      <sprite scale={[radius * 18, radius * 18, 1]} renderOrder={-4} raycast={() => null}>
        <spriteMaterial ref={halo} map={getGlowTexture('halo')} color="#b9cdf0" transparent blending={AdditiveBlending} depthWrite={false} />
      </sprite>
    </group>
  )
}

const PLANET_IDS = SKY_OBJECT_IDS.filter((id) => id !== 'sun' && id !== 'moon')

function Planet({ id }) {
  const sprite = useRef(null)
  const label = useRef(null)
  const material = useRef(null)
  const color = useMemo(() => new Color(BODIES[id].color).lerp(new Color('#ffffff'), 0.35).multiplyScalar(2.2), [id])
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
          map={getGlowTexture('planet')}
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
      <Landscape />
      <Cardinals />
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
