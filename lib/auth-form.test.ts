import { describe, expect, it } from 'vitest'
import {
  EMAIL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  normalizeApiFailure,
  resolveNextPath,
  validateCredentials,
} from './auth-form'
import { ApiError } from './api'

const validPassword = 'a'.repeat(PASSWORD_MIN_LENGTH)

describe('validateCredentials', () => {
  it('合法输入通过，并返回去除首尾空白的邮箱', () => {
    const result = validateCredentials({ email: ' user@example.com ', password: validPassword })

    expect(result.valid).toBe(true)
    expect(result.fields).toEqual({})
    expect(result.value).toEqual({ email: 'user@example.com', password: validPassword })
  })

  it('邮箱大小写不被改写', () => {
    const result = validateCredentials({ email: ' User@Example.COM ', password: validPassword })

    expect(result.valid).toBe(true)
    expect(result.value.email).toBe('User@Example.COM')
  })

  it('邮箱为空时提示必填', () => {
    const result = validateCredentials({ email: '   ', password: validPassword })

    expect(result.valid).toBe(false)
    expect(result.fields.email).toBe('请输入邮箱')
  })

  it('邮箱缺少 @ 时提示格式', () => {
    const result = validateCredentials({ email: 'userexample.com', password: validPassword })

    expect(result.valid).toBe(false)
    expect(result.fields.email).toBe('邮箱格式不正确')
  })

  it('邮箱缺少域名部分时提示格式', () => {
    const result = validateCredentials({ email: 'user@', password: validPassword })

    expect(result.valid).toBe(false)
    expect(result.fields.email).toBe('邮箱格式不正确')
  })

  it('邮箱超过长度上限时提示过长', () => {
    const result = validateCredentials({
      email: `${'a'.repeat(EMAIL_MAX_LENGTH)}@example.com`,
      password: validPassword,
    })

    expect(result.valid).toBe(false)
    expect(result.fields.email).toBe('邮箱过长')
  })

  it('密码为空时提示必填', () => {
    const result = validateCredentials({ email: 'user@example.com', password: '' })

    expect(result.valid).toBe(false)
    expect(result.fields.password).toBe('请输入密码')
  })

  it('7 位密码提示长度不足', () => {
    const result = validateCredentials({
      email: 'user@example.com',
      password: 'a'.repeat(PASSWORD_MIN_LENGTH - 1),
    })

    expect(result.valid).toBe(false)
    expect(result.fields.password).toBe('密码至少 8 位')
  })

  it('8 位密码通过', () => {
    const result = validateCredentials({
      email: 'user@example.com',
      password: 'a'.repeat(PASSWORD_MIN_LENGTH),
    })

    expect(result.valid).toBe(true)
    expect(result.fields).toEqual({})
  })

  it('64 位密码通过', () => {
    const result = validateCredentials({
      email: 'user@example.com',
      password: 'a'.repeat(PASSWORD_MAX_LENGTH),
    })

    expect(result.valid).toBe(true)
    expect(result.fields).toEqual({})
  })

  it('65 位密码提示超长', () => {
    const result = validateCredentials({
      email: 'user@example.com',
      password: 'a'.repeat(PASSWORD_MAX_LENGTH + 1),
    })

    expect(result.valid).toBe(false)
    expect(result.fields.password).toBe('密码最多 64 位')
  })

  it('两项都不合法时同时返回两条提示', () => {
    const result = validateCredentials({ email: 'nope', password: 'short' })

    expect(result.valid).toBe(false)
    expect(result.fields).toEqual({
      email: '邮箱格式不正确',
      password: '密码至少 8 位',
    })
  })
})

describe('resolveNextPath', () => {
  it('缺失时回落首页', () => {
    expect(resolveNextPath(undefined)).toBe('/')
  })

  it('空串回落首页', () => {
    expect(resolveNextPath('')).toBe('/')
  })

  it('首页原样返回', () => {
    expect(resolveNextPath('/')).toBe('/')
  })

  it('站内深层路径原样返回', () => {
    expect(resolveNextPath('/assistant')).toBe('/assistant')
  })

  it('协议相对地址回落首页', () => {
    expect(resolveNextPath('//evil.com')).toBe('/')
  })

  it('绝对外站地址回落首页', () => {
    expect(resolveNextPath('https://evil.com')).toBe('/')
  })

  it('含反斜杠的路径回落首页', () => {
    expect(resolveNextPath('/a\\b')).toBe('/')
  })

  // URL 解析器会先剥掉制表与换行，`/\n/evil.com` 因此等价于 `//evil.com`。
  it('含换行的路径回落首页', () => {
    expect(resolveNextPath('/\n/example.com')).toBe('/')
  })

  it('含制表符的路径回落首页', () => {
    expect(resolveNextPath('/\t/example.com')).toBe('/')
  })

  it('含回车的路径回落首页', () => {
    expect(resolveNextPath('/\r/example.com')).toBe('/')
  })

  it('含 NUL 控制字符的路径回落首页', () => {
    expect(resolveNextPath('/\u0000/example.com')).toBe('/')
  })

  it('带查询参数的站内路径原样返回', () => {
    expect(resolveNextPath('/assistant?topic=food')).toBe('/assistant?topic=food')
  })
})

/** 构造带 data 的异常：认证响应体的 data 需保留给字段级错误与冷却秒数。 */
function authError(message: string, code?: number, data?: unknown): ApiError {
  return Object.assign(new ApiError(message, code), { data })
}

describe('normalizeApiFailure', () => {
  it('401 归为未授权，展示服务端原文', () => {
    const failure = normalizeApiFailure(authError('邮箱或密码不正确', 40100))

    expect(failure.kind).toBe('unauthorized')
    expect(failure.formError).toBe('邮箱或密码不正确')
    expect(failure.fieldErrors).toEqual({})
    expect(failure.lockRemaining).toBe(0)
  })

  it('403 归为禁止访问，展示服务端原文', () => {
    const failure = normalizeApiFailure(authError('请先完成邮箱验证', 40300))

    expect(failure.kind).toBe('forbidden')
    expect(failure.formError).toBe('请先完成邮箱验证')
    expect(failure.lockRemaining).toBe(0)
  })

  it('423 归为锁定，并取出冷却秒数', () => {
    const failure = normalizeApiFailure(
      authError('尝试次数过多，请稍后再试', 42300, { retryAfterSeconds: 900 }),
    )

    expect(failure.kind).toBe('locked')
    expect(failure.formError).toBe('尝试次数过多，请稍后再试')
    expect(failure.lockRemaining).toBe(900)
  })

  it('400 把可匹配字段落到 fieldErrors，未匹配字段与顶层 message 并列展示', () => {
    const failure = normalizeApiFailure(
      authError('参数校验失败', 40000, {
        fields: [
          { field: 'email', message: '邮箱格式不正确' },
          { field: 'unknown', message: '未知字段错误' },
        ],
      }),
    )

    expect(failure.kind).toBe('invalid')
    expect(failure.fieldErrors).toEqual({ email: '邮箱格式不正确' })
    // 规格要求任一失败响应都原样展示 message，未匹配字段只能追加而不能替代它。
    expect(failure.formError).toBe('参数校验失败；未知字段错误')
    expect(failure.lockRemaining).toBe(0)
  })

  it('400 只有未匹配字段时也保留顶层 message', () => {
    const failure = normalizeApiFailure(
      authError('参数校验失败', 40000, {
        fields: [{ field: 'unknown', message: '未知字段错误' }],
      }),
    )

    expect(failure.fieldErrors).toEqual({})
    expect(failure.formError).toBe('参数校验失败；未知字段错误')
  })

  it('未知业务码仍展示服务端原文', () => {
    const failure = normalizeApiFailure(authError('服务器错误', 50000))

    expect(failure.kind).toBe('unknown')
    expect(failure.formError).toBe('服务器错误')
  })

  it('无 code 的网络异常给出固定提示', () => {
    const failure = normalizeApiFailure(new ApiError('无法连接到后端服务'))

    expect(failure.kind).toBe('network')
    expect(failure.formError).toBe('网络异常，请稍后重试')
    expect(failure.fieldErrors).toEqual({})
    expect(failure.lockRemaining).toBe(0)
  })
})
