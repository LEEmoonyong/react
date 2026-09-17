import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three'

const FONT_FAMILY = "Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', system-ui, sans-serif"

/**
 * 글자를 캔버스에 그려 텍스처로 만든다. 한글 폰트는 브라우저가 처리하므로 WebGL용 폰트 파일이 필요 없다.
 * @returns {{texture: CanvasTexture, aspect: number}} aspect = 가로 / 세로
 */
export function createTextTexture(text, { fontSize = 40, color = '#8fb4d6', weight = 400, shadow = false } = {}) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  const font = `${weight} ${fontSize}px ${FONT_FAMILY}`
  context.font = font
  const width = Math.ceil(context.measureText(text).width + fontSize * 0.6)
  const height = Math.ceil(fontSize * 1.5)
  canvas.width = width
  canvas.height = height

  context.font = font // 캔버스 크기를 바꾸면 컨텍스트가 초기화되므로 다시 지정
  context.fillStyle = color
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  if (shadow) {
    // 밝은 배경(은하 중심 등) 위에서도 읽히도록 어두운 그림자를 두 번 깐다
    context.shadowColor = 'rgba(0, 0, 0, 0.95)'
    context.shadowBlur = fontSize * 0.3
    context.fillText(text, width / 2, height / 2)
  }
  context.fillText(text, width / 2, height / 2)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.minFilter = LinearFilter
  texture.generateMipmaps = false
  return { texture, aspect: width / height }
}
