import { useEffect, useMemo } from 'react'
import { createTextTexture } from './textTexture.js'

/**
 * 화면에서 늘 같은 크기로 보이는 글자.
 * height는 화면 높이 대비 크기다 (시야각 50도에서 0.02는 화면 높이의 약 2%).
 */
export default function TextSprite({ text, position, height = 0.02, color, opacity = 1, renderOrder = 0, shadow = false }) {
  const { texture, aspect } = useMemo(() => createTextTexture(text, { color, shadow }), [text, color, shadow])
  useEffect(() => () => texture.dispose(), [texture])

  return (
    <sprite position={position} scale={[height * aspect, height, 1]} renderOrder={renderOrder}>
      <spriteMaterial map={texture} sizeAttenuation={false} transparent opacity={opacity} depthWrite={false} />
    </sprite>
  )
}
