import { useProgress } from '@react-three/drei'

// 텍스처를 불러오는 동안 진행률을 보여 준다. 그 사이 천체는 단색으로 먼저 나온다.
export default function LoadingOverlay() {
  const { active, progress } = useProgress()
  if (!active) return null
  return <div className="loading-overlay">텍스처 불러오는 중 {Math.round(progress)}%</div>
}
