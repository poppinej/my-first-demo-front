import { describe, expect, it } from 'vitest'

import { ALL_VALUE, CITIES, TOPICS, isKnownValue } from './filter-options'

const KEBAB_CASE = /^[a-z]+(?:-[a-z]+)*$/

describe('filter-options', () => {
  it('城市与主题常量各含 4 个选项，value 为 kebab-case 且 label 非空', () => {
    expect(CITIES).toHaveLength(4)
    expect(TOPICS).toHaveLength(4)

    for (const option of [...CITIES, ...TOPICS]) {
      expect(option.value).toMatch(KEBAB_CASE)
      expect(option.label.trim().length).toBeGreaterThan(0)
      expect(option.label.length).toBeLessThanOrEqual(30)
    }
  })

  it('「全部」哨兵值不与任何真实选项冲突', () => {
    expect(isKnownValue(ALL_VALUE, CITIES)).toBe(false)
    expect(isKnownValue(ALL_VALUE, TOPICS)).toBe(false)
  })

  it('isKnownValue 仅接受清单内的值', () => {
    expect(isKnownValue('beijing', CITIES)).toBe(true)
    expect(isKnownValue('city-walk', TOPICS)).toBe(true)
    expect(isKnownValue('atlantis', CITIES)).toBe(false)
    expect(isKnownValue(undefined, CITIES)).toBe(false)
  })
})
