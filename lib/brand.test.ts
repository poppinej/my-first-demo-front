import { describe, expect, it } from 'vitest'
import { BRAND_DESCRIPTION, BRAND_NAME, BRAND_TAGLINE, BRAND_TITLE } from './brand'

const PLACEHOLDER_PATTERN = /Learn App|脚手架|scaffold/i

describe('品牌常量', () => {
  it('对外品牌名为 WanderChina', () => {
    expect(BRAND_NAME).toBe('WanderChina')
  })

  it('标题、描述与标语非空且不含占位名', () => {
    for (const value of [BRAND_TITLE, BRAND_DESCRIPTION, BRAND_TAGLINE]) {
      expect(value.trim().length).toBeGreaterThan(0)
      expect(value).not.toMatch(PLACEHOLDER_PATTERN)
    }
  })
})
