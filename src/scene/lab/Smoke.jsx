import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, NormalBlending, ShaderMaterial } from 'three'
import { SECONDS_PER_DAY } from '../../astro/constants.js'
import { missionPosition, shipScenePosition } from '../../lab/shipScene.js'
import { clamp, cross, sub, unit } from '../../lab/vec.js'
import { bodyPositions } from '../../sim/bodyPositions.js'
import { simClock } from '../../sim/simClock.js'

// 연기와 먼지. 입자의 위치를 시뮬레이션 시각의 함수로 구하므로 멈추거나 되감아도 장면이 맞는다.

const vertexShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aSize;
attribute vec4 aColor;
uniform float uHeight;
varying vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  // 입자 크기도 묶음의 배율을 따른다
  float unit = length(modelMatrix[0].xyz);
  gl_PointSize = aSize * unit * projectionMatrix[1][1] * uHeight / max(2.0 * gl_Position.w, 1e-9);
  #include <logdepthbuf_vertex>
}`

const fragmentShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec4 vColor;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  #include <logdepthbuf_fragment>
  // 둥근 뭉치처럼 위쪽이 조금 더 밝다
  float shade = 0.82 + 0.25 * -p.y * (1.0 - r);
  gl_FragColor = vec4(vColor.rgb * shade, vColor.a * pow(1.0 - r, 1.3));
}`

/** 씨앗이 고정된 0~1 난수 */
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

/**
 * @param {(particles, jdTT) => boolean} update 입자를 채우고, 보일 것이 없으면 false
 *   particles.set(i, x, y, z, size, r, g, b, a)
 */
function Particles({ count, update }) {
  const points = useRef(null)
  const { geometry, material } = useMemo(() => {
    const geometry = new BufferGeometry()
    for (const [name, size] of [['position', 3], ['aSize', 1], ['aColor', 4]]) {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(count * size), size).setUsage(DynamicDrawUsage))
    }
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { uHeight: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
    })
    return { geometry, material }
  }, [count])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useFrame(({ gl }) => {
    if (!points.current) return
    const { position, aSize, aColor } = points.current.geometry.attributes
    const visible = update(
      {
        set(i, x, y, z, size, r, g, b, a) {
          position.setXYZ(i, x, y, z)
          aSize.setX(i, size)
          aColor.setXYZW(i, r, g, b, a)
        },
      },
      simClock.jdTT,
    )
    points.current.visible = visible
    if (!visible) return
    points.current.material.uniforms.uHeight.value = gl.domElement.height
    position.needsUpdate = aSize.needsUpdate = aColor.needsUpdate = true
  })
  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} raycast={() => null} visible={false} />
}

const PAD = 90
const TRAIL = 150
const TRAIL_SECONDS = 150

/** 발사대에서 옆으로 퍼지는 구름과, 로켓이 지나간 자리에 남는 연기 기둥 */
export function LaunchSmoke({ mission, size, mode }) {
  const group = useRef(null)
  const { plan, outcome } = mission
  const particles = useMemo(() => {
    const at = (seconds) => {
      const { position, anchor } = shipScenePosition(plan, missionPosition({ plan, outcome }, plan.launchJd + seconds / SECONDS_PER_DAY), mode)
      return sub(position, anchor)
    }
    const pad = at(0)
    const up = unit(pad)
    const east = unit(cross(Math.abs(up.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, up))
    const north = cross(up, east)
    const list = []
    for (let i = 0; i < PAD; i++) {
      const angle = hash(i) * Math.PI * 2
      const out = { x: 0, y: 0, z: 0 }
      for (const k of ['x', 'y', 'z']) out[k] = east[k] * Math.cos(angle) + north[k] * Math.sin(angle)
      list.push({ birth: -1.5 + (i / PAD) * 24, origin: pad, out, reach: 0.25 + 0.5 * hash(i + 500), rise: 0.05 + 0.2 * hash(i + 900), grow: 0.34, life: 60, seed: i })
    }
    for (let i = 0; i < TRAIL; i++) {
      // 낮은 곳일수록 촘촘하게 뿜는다
      const birth = TRAIL_SECONDS * (i / TRAIL) ** 1.6
      const angle = hash(i + 77) * Math.PI * 2
      const out = { x: 0, y: 0, z: 0 }
      for (const k of ['x', 'y', 'z']) out[k] = east[k] * Math.cos(angle) + north[k] * Math.sin(angle)
      list.push({ birth, origin: at(birth), out, reach: 0.12 * hash(i + 300), rise: -0.03, grow: 0.28, life: 85, seed: i + 200 })
    }
    return { list, up }
  }, [plan, outcome, mode])

  const update = (buffer, jdTT) => {
    const since = (jdTT - plan.launchJd) * SECONDS_PER_DAY
    const last = outcome.success ? Infinity : (outcome.endJd - plan.launchJd) * SECONDS_PER_DAY
    if (since < -1.5 || since > TRAIL_SECONDS + 90) return false
    const earth = bodyPositions.get('earth')
    group.current?.position.set(earth.x, earth.y, earth.z)
    const { list, up } = particles
    list.forEach((p, i) => {
      const age = since - p.birth
      if (age < 0 || age > p.life || p.birth > last) return buffer.set(i, 0, 0, 0, 0, 0, 0, 0, 0)
      const spread = 1 - Math.exp(-age / 7)
      const out = size * p.reach * spread
      const rise = size * p.rise * spread
      const hot = Math.exp(-age / 2.5) // 갓 나온 연기는 불꽃 빛을 받는다
      const tone = 0.62 + 0.2 * hash(p.seed + 40)
      buffer.set(
        i,
        p.origin.x + p.out.x * out + up.x * rise,
        p.origin.y + p.out.y * out + up.y * rise,
        p.origin.z + p.out.z * out + up.z * rise,
        size * (0.07 + p.grow * spread * (0.6 + 0.8 * hash(p.seed + 9))),
        tone + 0.45 * hot,
        tone + 0.12 * hot,
        tone * (1 - 0.35 * hot),
        0.5 * clamp(age / 0.6, 0, 1) * (1 - age / p.life) ** 1.4,
      )
    })
    return true
  }
  return (
    <group ref={group}>
      <Particles count={PAD + TRAIL} update={update} />
    </group>
  )
}

const DUST = 80

/** 착지할 때 바닥에서 원을 그리며 퍼지는 먼지. 착지점을 원점, 위쪽을 +Y로 하는 좌표에 그린다 */
export function LandingDust({ plan, color, retro }) {
  const tint = useMemo(() => new Color(color), [color])
  const update = (buffer, jdTT) => {
    const since = (jdTT - plan.arriveJd) * SECONDS_PER_DAY
    const start = retro ? -14 : 0
    if (since < start || since > 130) return false
    for (let i = 0; i < DUST; i++) {
      const age = since - start - (i / DUST) * (retro ? 18 : 4)
      const life = 50 + 60 * hash(i + 3)
      if (age < 0 || age > life) {
        buffer.set(i, 0, 0, 0, 0, 0, 0, 0, 0)
        continue
      }
      const angle = hash(i) * Math.PI * 2
      const spread = 1 - Math.exp(-age / 14)
      const r = 0.1 + (0.4 + 0.7 * hash(i + 60)) * spread
      const tone = 0.75 + 0.3 * hash(i + 20)
      buffer.set(i, r * Math.cos(angle), 0.03 + 0.22 * hash(i + 90) * spread, r * Math.sin(angle), 0.12 + 0.45 * spread, tint.r * tone, tint.g * tone, tint.b * tone, 0.5 * clamp(age / 2, 0, 1) * (1 - age / life) ** 1.3)
    }
    return true
  }
  return <Particles count={DUST} update={update} />
}
