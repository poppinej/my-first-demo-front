import { describe, expect, it } from 'vitest'
import { buildAuthCookies } from './auth-mock'

const ENDPOINT = 'http://localhost:3000/api/auth/login'

describe('buildAuthCookies 的 Secure 判定', () => {
  it('X-Forwarded-Proto 为 https 时两枚 cookie 都带 Secure', () => {
    const cookies = buildAuthCookies(ENDPOINT, 'https')

    expect(cookies).toHaveLength(2)

    for (const cookie of cookies) {
      expect(cookie).toContain('Secure')
    }
  })

  it('协议为 http 且没有转发头时两枚都不带 Secure', () => {
    const cookies = buildAuthCookies(ENDPOINT, null)

    expect(cookies).toHaveLength(2)

    for (const cookie of cookies) {
      expect(cookie).not.toContain('Secure')
    }
  })

  it('没有转发头时按请求协议判定', () => {
    const secure = buildAuthCookies('https://wanderchina.example/api/auth/login')

    for (const cookie of secure) {
      expect(cookie).toContain('Secure')
    }
  })

  it('转发头优先于请求协议，且多跳时只看第一段', () => {
    const downgraded = buildAuthCookies('https://wanderchina.example/api/auth/login', 'http')

    for (const cookie of downgraded) {
      expect(cookie).not.toContain('Secure')
    }

    const chained = buildAuthCookies(ENDPOINT, 'https, http')

    for (const cookie of chained) {
      expect(cookie).toContain('Secure')
    }
  })

  it('两枚 cookie 的路径与有效期不受 Secure 判定影响', () => {
    const [access, refresh] = buildAuthCookies(ENDPOINT, 'https')

    expect(access).toContain('Path=/')
    expect(access).toContain('Max-Age=900')
    expect(access).toContain('HttpOnly')
    expect(access).toContain('SameSite=Lax')
    expect(refresh).toContain('Path=/api/auth/refresh')
    expect(refresh).toContain('Max-Age=604800')
    expect(refresh).toContain('HttpOnly')
    expect(refresh).toContain('SameSite=Lax')
  })
})
