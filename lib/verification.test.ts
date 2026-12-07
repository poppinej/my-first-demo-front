import { describe, expect, it } from 'vitest'
import { CODE_LENGTH, RESEND_COOLDOWN_SECONDS } from './verification'

describe('验证码共享口径', () => {
  it('CODE_LENGTH 为 6', () => {
    expect(CODE_LENGTH).toBe(6)
  })

  it('重发冷却为 60 秒，与后端 resend-cooldown 取同一值', () => {
    expect(RESEND_COOLDOWN_SECONDS).toBe(60)
  })
})
