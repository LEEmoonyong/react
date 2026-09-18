import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Vector3 } from 'three'
import { targetIndicator } from '../input/touchFlight.js'
import { useSimStore } from '../store/useSimStore.js'
import { bodyName } from '../ui/bodyName.js'
import { formatLongDistance } from '../ui/info/format.js'
import { targetSceneRadius, targetScenePosition } from './targetPosition.js'

// 자유 비행 중 고른 천체의 위치 표시: 화면 안이면 그 자리에 동그라미, 밖이면 가장자리 화살표.
// 캔버스 밖 HUD 요소(#flight-target)를 프레임마다 직접 옮긴다 (React 다시 그리기 없이).

const point = new Vector3()
const viewSpace = new Vector3()

export default function FlightTarget() {
  const lastText = useRef(0)

  useFrame(({ camera, size }) => {
    const el = document.getElementById('flight-target')
    if (!el) return
    const { cameraMode, selectedId, scaleMode } = useSimStore.getState()
    const target = cameraMode === 'fly' ? targetScenePosition(selectedId, scaleMode) : null
    if (!target) {
      el.hidden = true
      return
    }
    el.hidden = false
    point.set(target.x, target.y, target.z)
    viewSpace.copy(point).applyMatrix4(camera.matrixWorldInverse)
    const behind = viewSpace.z > 0
    point.project(camera)
    const t = targetIndicator(point.x, point.y, behind, size.width, size.height, 48)
    el.style.transform = `translate(${t.x}px, ${t.y}px)`
    el.classList.toggle('is-offscreen', !t.onScreen)
    const arrow = el.firstElementChild
    if (arrow) arrow.style.transform = `rotate(${t.angle}rad)`

    // 이름과 거리 글자는 초당 5번만 바꾼다
    const now = performance.now()
    if (now - lastText.current < 200) return
    lastText.current = now
    const label = el.lastElementChild
    if (!label) return
    // 교육용 스케일은 거리가 압축되어 있어 이름만 보인다
    if (scaleMode !== 'real') {
      label.textContent = bodyName(selectedId)
      return
    }
    const centerAU = camera.position.distanceTo(point.set(target.x, target.y, target.z))
    label.textContent = `${bodyName(selectedId)} · ${formatLongDistance(Math.max(centerAU - targetSceneRadius(selectedId, scaleMode), 0))}`
  })

  return null
}
