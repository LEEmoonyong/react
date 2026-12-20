import { useProgress } from '@react-three/drei'
import { useEffect, useState } from 'react'

/** 불러오기가 잠깐 끊겼다 이어질 수 있어, 이만큼 조용하면 끝난 것으로 본다 */
const SETTLE_MS = 500
/** 네트워크가 느리거나 파일을 못 받아도 이때부터는 들어갈 수 있다 (천체는 단색으로 먼저 나온다) */
const GIVE_UP_MS = 15_000

/** 뒤에서 준비 중인 시뮬레이터의 텍스처 진행률. progress는 뒤로 가지 않는다 */
export function useSceneReady() {
  const { active, progress, total } = useProgress()
  const [shown, setShown] = useState(0)
  const [ready, setReady] = useState(false)

  const rounded = Math.round(progress)
  if (rounded > shown) setShown(rounded)

  useEffect(() => {
    if (active || total === 0) return
    const timer = setTimeout(() => setReady(true), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [active, total])

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), GIVE_UP_MS)
    return () => clearTimeout(timer)
  }, [])

  return { ready, progress: ready ? 100 : shown }
}
