import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, SRGBColorSpace, Vector3 } from 'three'
import { apparentMagnitude, splitHighLow } from '../../astro/stars.js'
import { STAR_NAMES_KO } from '../../data/starNames.js'
import { isPlanetKey, loadNearbyStars, starSceneRadius, starScenePosition, useNearbyStars } from '../../sim/nearbyStars.js'
import { sceneToRealAU, toScene } from '../../sim/scale.js'
import { useSimStore } from '../../store/useSimStore.js'
import TextSprite from '../labels/TextSprite.jsx'
import fragmentShader from '../shaders/stars.frag.glsl?raw'
import vertexShader from '../shaders/nearbyStars.vert.glsl?raw'
import { bvToRgb } from '../sky/skyMath.js'

// 태양에서 100광년 안의 별 약 4천 개를 실제 3D 위치에 그린다.
// - 점: 카메라 기준 상대 좌표 셰이더(떨림 없음), 카메라에서의 거리로 밝기를 다시 계산
// - 이름: 한국어 이름이 있는 별과 선택한 별. 지금 위치에서 3.5등급보다 밝거나 2광년 안이면 보인다
// - 가까이 다가간 별과 선택한 별은 빛나는 구로 그린다

const LABEL_MAX_MAGNITUDE = 3.5
const LABEL_NEAR_AU = 2 * 63_241
const GLOW_WITHIN_AU = 2000
const GLOW_SPRITE_RADII = 12 // 빛 번짐 스프라이트 크기(별 반지름의 배수)
const GLOW_LABEL_RADII = 5.5 // 빛 번짐이 밝게 보이는 반경

const cameraReal = new Vector3()
const scratch = {}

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
  gradient.addColorStop(0.25, 'rgba(255,255,255,0.6)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  glowTexture = new CanvasTexture(canvas)
  glowTexture.colorSpace = SRGBColorSpace
  return glowTexture
}

const colorOf = (star) => bvToRgb(star.ci ?? 0.6)

function StarPoints({ stars, scaleMode }) {
  const pixelRatio = useThree((state) => state.viewport.dpr)
  const material = useRef(null)

  const geometry = useMemo(() => {
    const n = stars.length
    const high = new Float32Array(n * 3)
    const low = new Float32Array(n * 3)
    const real = new Float32Array(n * 3)
    const absmag = new Float32Array(n)
    const color = new Float32Array(n * 3)
    stars.forEach((star, i) => {
      const scene = toScene(star.position, scaleMode, scratch)
      for (const [axis, value] of [scene.x, scene.y, scene.z].entries()) {
        const [h, l] = splitHighLow(value)
        high[i * 3 + axis] = h
        low[i * 3 + axis] = l
      }
      const realScene = toScene(star.position, 'real')
      real.set([realScene.x, realScene.y, realScene.z], i * 3)
      absmag[i] = star.absmag
      color.set(colorOf(star), i * 3)
    })
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)) // 개수만 알린다
    g.setAttribute('aHigh', new BufferAttribute(high, 3))
    g.setAttribute('aLow', new BufferAttribute(low, 3))
    g.setAttribute('aRealAU', new BufferAttribute(real, 3))
    g.setAttribute('aAbsMag', new BufferAttribute(absmag, 1))
    g.setAttribute('aColor', new BufferAttribute(color, 3))
    return g
  }, [stars, scaleMode])

  useEffect(() => () => geometry.dispose(), [geometry])

  const uniforms = useMemo(
    () => ({
      uCameraHigh: { value: new Vector3() },
      uCameraLow: { value: new Vector3() },
      uCameraRealAU: { value: new Vector3() },
      uPixelRatio: { value: 1 },
    }),
    [],
  )

  useFrame(({ camera }) => {
    const u = material.current?.uniforms
    if (!u) return
    const p = camera.position
    const [hx, lx] = splitHighLow(p.x)
    const [hy, ly] = splitHighLow(p.y)
    const [hz, lz] = splitHighLow(p.z)
    u.uCameraHigh.value.set(hx, hy, hz)
    u.uCameraLow.value.set(lx, ly, lz)
    sceneToRealAU(p, useSimStore.getState().scaleMode, scratch)
    u.uCameraRealAU.value.set(scratch.x, scratch.y, scratch.z)
    u.uPixelRatio.value = pixelRatio
  })

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={-6}>
      <shaderMaterial
        ref={material}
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

const selectStar = (key) => (event) => {
  if (event.delta > 4) return
  event.stopPropagation()
  useSimStore.getState().select(key)
}

function StarLabel({ star, scaleMode, selected }) {
  const group = useRef(null)
  const position = useMemo(() => starScenePosition(star.key, scaleMode), [star, scaleMode])
  const height = selected ? 0.022 : 0.017

  useFrame(({ camera }) => {
    if (!group.current || !position) return
    sceneToRealAU(camera.position, scaleMode, cameraReal)
    const real = toScene(star.position, 'real', scratch)
    const distance = Math.hypot(real.x - cameraReal.x, real.y - cameraReal.y, real.z - cameraReal.z)
    group.current.visible = selected || distance < LABEL_NEAR_AU || apparentMagnitude(star.absmag, distance) < LABEL_MAX_MAGNITUDE

    // 가까이 가서 빛 번짐이 커지면 이름이 그 안에 묻히지 않게 번짐 아래로 내린다
    const sprite = group.current.children[0]
    if (!sprite?.center) return
    const sceneDistance = camera.position.distanceTo(group.current.position)
    const glowFraction = (GLOW_LABEL_RADII * starSceneRadius(star.key, scaleMode)) / sceneDistance / (2 * Math.tan((camera.fov * Math.PI) / 360))
    sprite.center.y = 0.5 + Math.min(glowFraction, 0.35) / height
  })

  if (!position) return null
  return (
    <group ref={group} position={[position.x, position.y, position.z]} onClick={selectStar(star.key)}>
      <TextSprite text={`  ${star.name}`} position={[0, 0, 0]} height={height} color={selected ? '#ffffff' : '#ffe7b0'} renderOrder={-5} />
    </group>
  )
}

/** 가까이 다가간 별: 실제 반지름(광도로 어림)의 빛나는 구와 빛 번짐 */
function StarGlow({ star, scaleMode }) {
  const group = useRef(null)
  const position = starScenePosition(star.key, scaleMode)
  const radius = starSceneRadius(star.key, scaleMode)
  // 교육용 스케일은 별을 크게 키워 두었으므로 빛 번짐을 작게 해 가까운 행성 궤도를 가리지 않게 한다
  const glow = radius * (scaleMode === 'real' ? GLOW_SPRITE_RADII : 2.5)
  // 교육용 스케일에서는 별이 크게 그려지므로 번짐(Bloom)을 줄여 둘레의 행성을 덜 가린다
  const color = useMemo(() => new Color(...colorOf(star)).multiplyScalar(scaleMode === 'real' ? 2.2 : 1.15), [star, scaleMode])
  if (!position) return null
  return (
    <group ref={group} position={[position.x, position.y, position.z]} onClick={selectStar(star.key)}>
      <mesh>
        <sphereGeometry args={[radius, 32, 16]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <sprite scale={[glow, glow, 1]}>
        <spriteMaterial map={getGlowTexture()} color={color} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
    </group>
  )
}

/** 카메라에서 실제 거리 GLOW_WITHIN_AU 안에 있는 별들의 key (0.5초마다 갱신) */
function useNearestStarKeys(stars, scaleMode) {
  const [keys, setKeys] = useState([])
  const elapsed = useRef(0)
  useFrame(({ camera }, delta) => {
    elapsed.current += delta
    if (!stars || elapsed.current < 0.5) return
    elapsed.current = 0
    sceneToRealAU(camera.position, scaleMode, cameraReal)
    const near = []
    for (const star of stars) {
      const real = toScene(star.position, 'real', scratch)
      if (Math.hypot(real.x - cameraReal.x, real.y - cameraReal.y, real.z - cameraReal.z) < GLOW_WITHIN_AU) near.push(star.key)
    }
    setKeys((previous) => (previous.length === near.length && previous.every((k, i) => k === near[i]) ? previous : near))
  })
  return keys
}

export default function NearbyStars() {
  const { stars, byKey, planetByKey, systemById } = useNearbyStars()
  const scaleMode = useSimStore((state) => state.scaleMode)
  const selectedId = useSimStore((state) => state.selectedId)

  useEffect(() => {
    loadNearbyStars()
  }, [])

  const labelled = useMemo(() => (stars ?? []).filter((star) => star.proper && STAR_NAMES_KO[star.proper]), [stars])

  const glowKeys = useNearestStarKeys(stars, scaleMode)

  if (!stars) return null
  // 외계행성을 고르면 그 주인 별을 고른 별처럼 빛나게 한다
  const selectedStarKey = isPlanetKey(selectedId) ? systemById.get(planetByKey.get(selectedId)?.systemId)?.starKey : selectedId
  const selectedStar = selectedStarKey?.startsWith('star:') ? (byKey.get(selectedStarKey) ?? null) : null
  const extraLabel = selectedStar && !labelled.includes(selectedStar) ? [selectedStar] : []
  const glowStars = stars.filter((star) => glowKeys.includes(star.key) || star === selectedStar)

  return (
    <>
      <StarPoints stars={stars} scaleMode={scaleMode} />
      {[...labelled, ...extraLabel].map((star) => (
        <StarLabel key={star.key} star={star} scaleMode={scaleMode} selected={star === selectedStar} />
      ))}
      {glowStars.map((star) => (
        <StarGlow key={star.key} star={star} scaleMode={scaleMode} />
      ))}
    </>
  )
}
