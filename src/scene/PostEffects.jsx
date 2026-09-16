import { Bloom, EffectComposer } from '@react-three/postprocessing'

// 밝기가 1을 넘는 곳(태양)만 번지게 한다. 별·궤도선·글자는 1을 넘지 않아 번지지 않는다.
// 톤 매핑은 쓰지 않는다: 궤도선·그리드·라벨 색이 설계한 그대로 보이게 하기 위해서다.
export default function PostEffects() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.25} intensity={1.3} />
    </EffectComposer>
  )
}
