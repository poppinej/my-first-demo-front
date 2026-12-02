import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BRAND_DESCRIPTION, BRAND_NAME } from '@/lib/brand'
import { siteMetadata } from '@/lib/site-metadata'

const PLACEHOLDER_PATTERN = /Learn App|脚手架|scaffold/i

describe('站点元数据', () => {
  it('标题包含品牌名并保留页面主题模板', () => {
    expect(siteMetadata.title).toMatchObject({
      default: expect.stringContaining(BRAND_NAME),
      template: expect.stringContaining(BRAND_NAME),
    })
  })

  it('描述表明产品定位且不含占位项目名', () => {
    expect(siteMetadata.description).toBe(BRAND_DESCRIPTION)
    expect(siteMetadata.description).not.toMatch(PLACEHOLDER_PATTERN)
  })

  it('输出 Open Graph 元数据', () => {
    expect(siteMetadata.openGraph).toMatchObject({
      title: expect.stringContaining(BRAND_NAME),
      description: BRAND_DESCRIPTION,
    })
  })

  it('存在可解析的品牌图标 SVG', () => {
    const iconPath = path.resolve(process.cwd(), 'app', 'icon.svg')
    expect(existsSync(iconPath)).toBe(true)

    const svg = readFileSync(iconPath, 'utf8')
    expect(svg).toContain('<svg')
    expect(svg.toLowerCase()).toContain('#b23a25')
  })

  it('分享图导出 1200x630 与含品牌名的 alt', async () => {
    const ogImage = await import('./opengraph-image')

    expect(ogImage.size).toEqual({ width: 1200, height: 630 })
    expect(ogImage.alt).toContain(BRAND_NAME)
  })
})
