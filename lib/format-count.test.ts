import { describe, expect, it } from 'vitest'

import { formatCount } from './format-count'

describe('formatCount', () => {
  it('千位以内原样显示', () => {
    expect(formatCount(0)).toBe('0')
    expect(formatCount(1)).toBe('1')
    expect(formatCount(999)).toBe('999')
  })

  it('千位截断到一位小数，不四舍五入', () => {
    expect(formatCount(1000)).toBe('1k')
    expect(formatCount(1099)).toBe('1k')
    expect(formatCount(1234)).toBe('1.2k')
    expect(formatCount(1999)).toBe('1.9k')
  })

  it('百万位用 m', () => {
    expect(formatCount(1000000)).toBe('1m')
    expect(formatCount(1234567)).toBe('1.2m')
  })

  it('非法输入按 0 处理', () => {
    expect(formatCount(-1)).toBe('0')
    expect(formatCount(Number.NaN)).toBe('0')
    expect(formatCount(Number.POSITIVE_INFINITY)).toBe('0')
  })
})
