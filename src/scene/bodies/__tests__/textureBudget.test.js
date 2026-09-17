import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { BODIES } from '../../../data/bodies.js'

// 10단계 기준: 기본 텍스처의 GPU 메모리 약 150 MB 미만.
// GPU에는 압축이 풀린 RGBA(픽셀당 4바이트)로 올라가고, 밉맵이 1/3을 더한다.

const TEXTURE_DIR = join(process.cwd(), 'public', 'textures')

describe('텍스처 GPU 메모리', () => {
  it('앱이 쓰는 텍스처 파일이 모두 있다', () => {
    const files = new Set(readdirSync(TEXTURE_DIR))
    for (const body of Object.values(BODIES)) {
      const used = [body.texture, body.rings?.texture, ...Object.values(body.textures ?? {})].filter(Boolean)
      for (const file of used) expect(files.has(file), file).toBe(true)
    }
  })

  it('밉맵을 포함해 150 MB 미만이다', async () => {
    const files = readdirSync(TEXTURE_DIR).filter((f) => f.endsWith('.webp'))
    let bytes = 0
    for (const file of files) {
      const { width, height } = await sharp(join(TEXTURE_DIR, file)).metadata()
      bytes += width * height * 4 * (4 / 3)
    }
    const mb = bytes / 1024 / 1024
    console.log(`텍스처 ${files.length}개, GPU 메모리 약 ${mb.toFixed(1)} MB`)
    expect(mb).toBeLessThan(150)
  })
})
