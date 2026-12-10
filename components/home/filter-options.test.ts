import { describe, expect, it } from 'vitest'

import { ALL_VALUE, TOPICS, isKnownValue } from './filter-options'

const KEBAB_CASE = /^[a-z]+(?:-[a-z]+)*$/

describe('filter-options', () => {
  it('主题常量含 4 个选项，value 为 kebab-case 且 label 非空', () => {
    expect(TOPICS).toHaveLength(4)

    for (const option of TOPICS) {
      expect(option.value).toMatch(KEBAB_CASE)
      expect(option.label.trim().length).toBeGreaterThan(0)
      expect(option.label.length).toBeLessThanOrEqual(30)
    }
  })

  it('「全部」哨兵值不与任何真实选项冲突', () => {
    expect(isKnownValue(ALL_VALUE, TOPICS)).toBe(false)
  })

  it('isKnownValue 仅接受清单内的值', () => {
    expect(isKnownValue('city-walk', TOPICS)).toBe(true)
    expect(isKnownValue('atlantis', TOPICS)).toBe(false)
    expect(isKnownValue(undefined, TOPICS)).toBe(false)
  })
})
