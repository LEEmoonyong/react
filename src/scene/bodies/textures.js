import { useTexture } from '@react-three/drei'
import { NoColorSpace, SRGBColorSpace } from 'three'

export const textureUrl = (file) => `${import.meta.env.BASE_URL}textures/${file}`

const asColor = (texture) => {
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
}

const asData = (texture) => {
  texture.colorSpace = NoColorSpace
}

/** 색 텍스처 (sRGB로 해석) */
export function useColorTexture(file) {
  return useTexture(textureUrl(file), asColor)
}

/** 반사도·투명도처럼 값 자체가 의미인 텍스처 (색 공간 변환 없음) */
export function useDataTexture(file) {
  return useTexture(textureUrl(file), asData)
}
