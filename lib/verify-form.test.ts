import { describe, expect, it } from 'vitest'
import { validateVerificationInput } from './verify-form'

describe('validateVerificationInput', () => {
  it('合法输入通过，邮箱按 trim 返回', () => {
    const result = validateVerificationInput({ email: '  User@Example.com ', code: '123456' })

    expect(result.valid).toBe(true)
    expect(result.value).toEqual({ email: 'User@Example.com', code: '123456' })
    expect(result.fields).toEqual({})
  })

  it('空邮箱给出提示', () => {
    const result = validateVerificationInput({ email: '   ', code: '123456' })

    expect(result.valid).toBe(false)
    expect(result.fields.email).toBe('请输入邮箱')
  })

  it('邮箱格式不正确给出提示', () => {
    const result = validateVerificationInput({ email: 'not-an-email', code: '123456' })

    expect(result.valid).toBe(false)
    expect(result.fields.email).toBe('邮箱格式不正确')
  })

  it('空验证码给出提示', () => {
    const result = validateVerificationInput({ email: 'user@example.com', code: '  ' })

    expect(result.valid).toBe(false)
    expect(result.fields.code).toBe('请输入验证码')
  })

  it.each(['12345', '1234567', '12a456', 'abcdef'])('非 6 位数字「%s」被拒绝', (code) => {
    const result = validateVerificationInput({ email: 'user@example.com', code })

    expect(result.valid).toBe(false)
    expect(result.fields.code).toBe('验证码需为 6 位数字')
  })

  it('验证码首尾空白被去掉后再判断位数', () => {
    const result = validateVerificationInput({ email: 'user@example.com', code: ' 123456 ' })

    expect(result.valid).toBe(true)
    expect(result.value.code).toBe('123456')
  })
})
