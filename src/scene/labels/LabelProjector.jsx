import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { Vector3 } from 'three'
import { spacecraftActive } from '../../astro/spacecraft.js'
import { sceneSpheres } from '../../camera/sceneSpheres.js'
import { BODIES } from '../../data/bodies.js'
import { simClock } from '../../sim/simClock.js'
import { useSimStore } from '../../store/useSimStore.js'
import { projectedRadiusPx, resolveOverlaps, segmentHitsSphere } from './labelLayout.js'
import { labelElements } from './labelRegistry.js'

// 천체 위치를 화면 좌표로 옮겨 라벨·점 마커를 배치한다.
// - 화면에서 3px보다 작은 천체는 점 마커로 보여 준다 (실제 스케일에서도 위치를 찾고 클릭할 수 있게)
// - 태양·행성 뒤에 가려진 천체의 라벨은 숨긴다
// - 라벨이 겹치면 우선순위(선택 > 태양 > 행성 > 왜소행성 > 위성)가 낮은 것을 숨긴다
// - 위성이 화면에서 모행성에 붙어 보일 만큼 멀리 있으면 위성의 라벨과 점을 숨긴다

const PRIORITY = { star: 0, planet: 1, dwarf: 2, spacecraft: 2.2, asteroid: 2.5, comet: 2.5, interstellar: 2.5, moon: 3 }
// 같은 종류끼리 겹치면 지구 라벨을 남긴다
const priorityOf = (id, selectedId) => (id === selectedId ? -1 : id === 'earth' ? 0.5 : PRIORITY[BODIES[id].kind])
const LABEL_HEIGHT = 18
const MARKER_MAX_PX = 3
// 위성과 모행성 사이가 화면에서 (모행성 반지름 + 이 값)보다 가까우면 위성을 숨긴다
const MOON_MIN_GAP_PX = 10
const projected = new Vector3()

export default function LabelProjector() {
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  const widths = useRef(new Map())
  const frame = useRef(0)

  useFrame(() => {
    const { scaleMode, showLabels, selectedId } = useSimStore.getState()
    frame.current += 1

    const spheres = sceneSpheres(scaleMode)
    const screen = new Map()

    const items = []
    for (const sphere of spheres) {
      const el = labelElements.get(sphere.id)
      if (!el) continue
      const { x: cx, y: cy, z: cz } = sphere.center

      projected.set(cx, cy, cz).project(camera)
      const x = ((projected.x + 1) / 2) * size.width
      const y = ((1 - projected.y) / 2) * size.height
      const inView =
        projected.z < 1 && x > -40 && x < size.width + 40 && y > -20 && y < size.height + 20

      const occluded =
        inView &&
        spheres.some(
          (other) =>
            other.id !== sphere.id &&
            segmentHitsSphere(camera.position, sphere.center, other.center, other.radius),
        )

      const distance = Math.hypot(camera.position.x - cx, camera.position.y - cy, camera.position.z - cz)
      const radiusPx = projectedRadiusPx(sphere.radius, distance, camera.fov, size.height)

      // 라벨 너비는 가끔만 잰다 (매 프레임 레이아웃 계산을 피하려고)
      if (frame.current % 60 === 1 || !widths.current.get(sphere.id)) {
        widths.current.set(sphere.id, el.lastElementChild?.offsetWidth ?? 0)
      }

      screen.set(sphere.id, { x, y, radiusPx })
      const isMarker = radiusPx < MARKER_MAX_PX
      const labelOffset = (isMarker ? 4 : Math.min(radiusPx, size.height)) + 6
      items.push({
        id: sphere.id,
        el,
        x,
        y,
        radiusPx,
        isMarker,
        parent: sphere.parent,
        rect: {
          id: sphere.id,
          x: x + labelOffset,
          y: y - LABEL_HEIGHT / 2,
          width: widths.current.get(sphere.id) || 48,
          height: LABEL_HEIGHT,
          priority: priorityOf(sphere.id, selectedId),
          visible:
            inView &&
            !occluded &&
            (showLabels || sphere.id === selectedId) &&
            // 발사 전이거나 궤적 자료가 끝난 탐사선은 감춘다
            (BODIES[sphere.id].kind !== 'spacecraft' || spacecraftActive(sphere.id, simClock.jdTT)),
        },
      })
    }

    for (const item of items) {
      if (!item.parent || item.id === selectedId) continue
      const parent = screen.get(item.parent)
      if (!parent) continue
      const gap = Math.hypot(item.x - parent.x, item.y - parent.y)
      if (gap < Math.max(parent.radiusPx, MARKER_MAX_PX) + MOON_MIN_GAP_PX) item.rect.visible = false
    }

    const shown = resolveOverlaps(items.map((item) => item.rect))
    for (const item of items) {
      const style = item.el.style
      if (!shown.has(item.id)) {
        style.visibility = 'hidden'
        continue
      }
      style.visibility = 'visible'
      style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0)`
      style.setProperty('--label-offset', `${(item.rect.x - item.x).toFixed(1)}px`)
      item.el.dataset.marker = item.isMarker ? '1' : '0'
    }
  })

  return null
}
