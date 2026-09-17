import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { BufferAttribute, BufferGeometry, Color } from 'three'
import { CATALOG_STRIDE } from '../../astro/smallBodyField.js'
import { EARTH_ORBIT_UNITS } from '../../sim/scale.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import fragmentShader from '../shaders/smallBodies.frag.glsl?raw'
import vertexShader from '../shaders/smallBodies.vert.glsl?raw'

// JPL SBDB 소천체 약 3.7만 개를 점으로 그린다. 위치는 정점 셰이더가 매 프레임 계산하고,
// CPU는 시각(uDays)과 스케일 모드만 넘긴다. 목록은 번들에 넣지 않고 실행할 때 불러온다.

const DEG = Math.PI / 180

// 무리별 색·크기·불투명도와 켜고 끄는 설정
const STYLE = {
  mainBelt: { color: '#a8998a', size: 1.6, opacity: 0.55, toggle: 'showAsteroidBelt' },
  trojans: { color: '#8cc98a', size: 1.8, opacity: 0.65, toggle: 'showAsteroidBelt' },
  nearEarth: { color: '#ff8a65', size: 2.2, opacity: 0.8, toggle: 'showNearEarth' },
  centaurs: { color: '#c9a0dc', size: 2, opacity: 0.75, toggle: 'showKuiperBelt' },
  kuiperBelt: { color: '#7fb4e6', size: 1.8, opacity: 0.65, toggle: 'showKuiperBelt' },
}

// 모든 무리가 같은 시각·스케일 uniform 객체를 공유한다 (프레임마다 값 하나씩만 바꾼다).
// 이 컴포넌트는 씬에 하나만 있다.
const SHARED_UNIFORMS = {
  uDays: { value: 0 },
  uEducational: { value: 1 },
  uEarthOrbitUnits: { value: EARTH_ORBIT_UNITS },
  uPixelRatio: { value: 1 },
}

let catalogPromise = null
function loadCatalog() {
  catalogPromise ??= fetch(`${import.meta.env.BASE_URL}data/small-bodies.json`).then((response) => {
    if (!response.ok) throw new Error(`소천체 목록을 불러오지 못했습니다 (${response.status})`)
    return response.json()
  })
  return catalogPromise
}

function buildGeometry({ data, count }) {
  const shape = new Float32Array(count * 3)
  const angles = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const o = i * CATALOG_STRIDE
    shape[i * 3] = data[o]
    shape[i * 3 + 1] = data[o + 1]
    shape[i * 3 + 2] = data[o + 5] * DEG
    angles[i * 3] = data[o + 2] * DEG
    angles[i * 3 + 1] = data[o + 3] * DEG
    angles[i * 3 + 2] = data[o + 4] * DEG
  }
  const geometry = new BufferGeometry()
  // 위치는 셰이더가 정하지만, 그릴 점 개수를 알리려고 빈 position이 필요하다
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('aShape', new BufferAttribute(shape, 3))
  geometry.setAttribute('aAngles', new BufferAttribute(angles, 3))
  return geometry
}

function createUniforms(style, shared) {
  return {
    ...shared,
    uColor: { value: new Color(style.color) },
    uOpacity: { value: style.opacity },
    uSize: { value: style.size },
  }
}

export default function SmallBodyField() {
  const [catalog, setCatalog] = useState(null)
  const pixelRatio = useThree((state) => state.viewport.dpr)
  const showAsteroidBelt = useSimStore((state) => state.showAsteroidBelt)
  const showNearEarth = useSimStore((state) => state.showNearEarth)
  const showKuiperBelt = useSimStore((state) => state.showKuiperBelt)
  const visible = { showAsteroidBelt, showNearEarth, showKuiperBelt }

  useEffect(() => {
    let cancelled = false
    loadCatalog()
      .then((json) => !cancelled && setCatalog(json))
      .catch((error) => console.warn(error.message))
    return () => {
      cancelled = true
    }
  }, [])

  const layers = useMemo(() => {
    if (!catalog) return []
    return catalog.groups
      .filter((group) => STYLE[group.id])
      .map((group) => ({
        id: group.id,
        geometry: buildGeometry(group),
        uniforms: createUniforms(STYLE[group.id], SHARED_UNIFORMS),
      }))
  }, [catalog])

  useEffect(() => () => layers.forEach((layer) => layer.geometry.dispose()), [layers])

  useFrame(() => {
    const u = SHARED_UNIFORMS
    u.uDays.value = catalog ? simClock.jdTT - catalog.referenceEpochJD : 0
    u.uEducational.value = useSimStore.getState().scaleMode === 'real' ? 0 : 1
    u.uPixelRatio.value = pixelRatio
  })

  return layers.map((layer) =>
    visible[STYLE[layer.id].toggle] ? (
      <points key={layer.id} geometry={layer.geometry} frustumCulled={false} renderOrder={-1}>
        <shaderMaterial
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={layer.uniforms}
          transparent
          depthWrite={false}
        />
      </points>
    ) : null,
  )
}
