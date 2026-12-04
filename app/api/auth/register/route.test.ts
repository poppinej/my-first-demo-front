// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { DELETE, GET, PATCH, POST, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/auth/register'

const validCredentials = { email: 'newcomer@example.com', password: 'password123' }

function jsonRequest(body: unknown): Request {
  return new Request(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function setCookies(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }

  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie()
  }

  const single = response.headers.get('set-cookie')

  return single ? [single] : []
}

describe('POST /api/auth/register（mock 端点）', () => {
  const originalMockFlag = process.env.AUTH_MOCK

  afterEach(() => {
    if (originalMockFlag === undefined) {
      delete process.env.AUTH_MOCK
    } else {
      process.env.AUTH_MOCK = originalMockFlag
    }
  })

  it('注册成功与登录成功同形：200 且 code=0', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(jsonRequest(validCredentials))
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(200)
    expect(Object.keys(body).sort()).toEqual(['code', 'data', 'message'])
    expect(body.code).toBe(0)
    expect(body.data).toBeNull()
  })

  it('注册成功同样下发两枚 cookie，属性一致且本地 http 不带 Secure', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(jsonRequest(validCredentials))
    const cookies = setCookies(response)

    expect(cookies).toHaveLength(2)

    const access = cookies.find((value) => value.startsWith('auth_token='))
    const refresh = cookies.find((value) => value.startsWith('refresh_token='))

    expect(access).toContain('HttpOnly')
    expect(access).toContain('SameSite=Lax')
    expect(access).toContain('Path=/')
    expect(access).toContain('Max-Age=900')
    expect(refresh).toContain('Path=/api/auth/refresh')
    expect(refresh).toContain('Max-Age=604800')

    for (const cookie of cookies) {
      expect(cookie).not.toContain('Secure')
    }
  })

  it('响应体不含 token 值', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(jsonRequest(validCredentials))
    const serialized = JSON.stringify(await response.json())

    for (const cookie of setCookies(response)) {
      const value = cookie.split(';')[0]?.split('=')[1]

      if (value) {
        expect(serialized).not.toContain(value)
      }
    }
  })

  it('GET / PUT / PATCH / DELETE 都是 405 + 统一错误体且不下发 cookie', async () => {
    process.env.AUTH_MOCK = '1'

    for (const handler of [GET, PUT, PATCH, DELETE]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40000 })
      expect(setCookies(response)).toEqual([])
    }
  })
})
