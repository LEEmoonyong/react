import { useEffect, useRef, useState } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  GLSL3,
  LinearMipmapLinearFilter,
  LoadingManager,
  Matrix3,
  Mesh,
  RawShaderMaterial,
  TextureLoader,
  Vector2,
  WebGLRenderer,
} from 'three'
import { textureUrl } from '../../scene/bodies/textures.js'
import fragmentShader from './earth.frag.glsl?raw'

const VERTEX_SHADER = `
in vec3 position;
void main() { gl_Position = vec4(position, 1.0); }
`

/** 지구의 자리와 크기(픽셀). 지평선이 화면 가운데쯤 걸리고 그 위 하늘에 글이 놓인다 */
function layout(width, height) {
  const radius = Math.max(0.62 * width, 0.62 * height)
  const horizon = (width >= height ? 0.47 : 0.5) * height
  return { x: 0.5 * width, y: horizon - radius, radius }
}

// 화면 위쪽에 보이는 지평선 바로 아래에 한반도가 오도록 지구를 돌려 놓는다
const FACING = { latitude: -17, longitude: 124, roll: 8 }

/** 화면 좌표(x 오른쪽, y 위, z 앞) → 지구 고정 좌표 */
function screenToEarth({ latitude, longitude, roll }) {
  const [lat, lon, tilt] = [latitude, longitude, roll].map((degrees) => (degrees * Math.PI) / 180)
  const east = [-Math.sin(lon), Math.cos(lon), 0]
  const north = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)]
  const out = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]
  const right = east.map((value, i) => value * Math.cos(tilt) + north[i] * Math.sin(tilt))
  const up = north.map((value, i) => value * Math.cos(tilt) - east[i] * Math.sin(tilt))
  return new Matrix3().set(right[0], up[0], out[0], right[1], up[1], out[1], right[2], up[2], out[2])
}

const TEXTURES = { uDay: 'earth_day.webp', uNight: 'earth_night.webp', uClouds: 'earth_clouds.webp' }

// 뒤에서 시뮬레이터가 텍스처를 받는 동안 GPU를 나눠 쓰지 않도록, 크기가 바뀔 때만 한 장 그린다.
// 천천히 다가가는 움직임은 CSS가 맡는다.
export default function EarthBackdrop() {
  const root = useRef(null)
  const [drawn, setDrawn] = useState(false)

  useEffect(() => {
    const container = root.current
    let renderer
    try {
      renderer = new WebGLRenderer({ antialias: false, powerPreference: 'low-power' })
    } catch {
      return // WebGL을 못 쓰면 검은 배경으로 둔다
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    container.append(renderer.domElement)

    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    const material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: VERTEX_SHADER,
      fragmentShader,
      depthTest: false,
      uniforms: {
        uCenter: { value: new Vector2() },
        uRadius: { value: 1 },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uToEarth: { value: screenToEarth(FACING) },
        uDay: { value: null },
        uNight: { value: null },
        uClouds: { value: null },
      },
    })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    const camera = new Camera()

    const draw = () => {
      const { clientWidth: width, clientHeight: height } = container
      if (!material.uniforms.uDay.value || !width || !height) return
      const ratio = renderer.getPixelRatio()
      const { x, y, radius } = layout(width, height)
      renderer.setSize(width, height)
      material.uniforms.uCenter.value.set(x * ratio, y * ratio)
      material.uniforms.uRadius.value = radius * ratio
      renderer.render(mesh, camera)
    }

    // 시뮬레이터의 불러오기 진행률에 섞이지 않게 따로 받는다
    let disposed = false
    const loader = new TextureLoader(new LoadingManager())
    const names = Object.keys(TEXTURES)
    Promise.all(names.map((name) => loader.loadAsync(textureUrl(TEXTURES[name])))).then(
      (textures) => {
        if (disposed) return
        textures.forEach((texture, i) => {
          texture.minFilter = LinearMipmapLinearFilter
          texture.anisotropy = 8
          material.uniforms[names[i]].value = texture
        })
        draw()
        setDrawn(true)
      },
      () => {}, // 못 받으면 검은 배경으로 둔다
    )
    const observer = new ResizeObserver(draw)
    observer.observe(container)

    return () => {
      disposed = true
      observer.disconnect()
      for (const name of names) material.uniforms[name].value?.dispose()
      geometry.dispose()
      material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [])

  return <div ref={root} className={`intro-backdrop ${drawn ? 'is-drawn' : ''}`} aria-hidden="true" />
}
