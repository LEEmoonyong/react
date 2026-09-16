import { sceneDistance } from '../sim/scale.js'
import { useSimStore } from '../store/useSimStore.js'

// 태양 위치의 점광원.
// 기본값은 거리에 따라 어두워지지 않게(decay 0) 해서 해왕성까지 모두 잘 보이게 한다.
// "빛 감쇠"를 켜면 거리 제곱에 반비례(decay 2)하고, 지구 거리에서 밝기가 같도록 세기를 맞춘다.
// 실제 스케일에서 해왕성은 지구보다 약 900배 어둡다. 교육용 스케일은 거리를 압축해서 차이가 줄어든다.
// three.js의 물리 기반 조명에서 Lambert 반사는 1/π이 곱해지므로 세기에 π를 곱해 알베도를 그대로 살린다.
export default function SolarLight() {
  const scaleMode = useSimStore((state) => state.scaleMode)
  const realistic = useSimStore((state) => state.realisticLight)
  const earthDistance = sceneDistance(1, scaleMode)

  return (
    <>
      <pointLight
        position={[0, 0, 0]}
        intensity={Math.PI * (realistic ? earthDistance ** 2 : 1)}
        decay={realistic ? 2 : 0}
        distance={0}
      />
      <ambientLight intensity={0.08} />
    </>
  )
}
