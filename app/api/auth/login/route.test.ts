// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DELETE, GET, PATCH, POST, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/auth/login'

const validCredentials = { email: 'user@example.com', password: 'password123' }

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

describe('POST /api/auth/login（mock 端点）', () => {
  const originalMockFlag = process.env.AUTH_MOCK

  afterEach(() => {
    vi.restoreAllMocks()

    if (originalMockFlag === undefined) {
      delete process.env.AUTH_MOCK
    } else {
      process.env.AUTH_MOCK = originalMockFlag
    }
  })

  it('未开启 mock 时把请求转发到 BACKEND_URL，并携带浏览器 Cookie', async () => {
    delete process.env.AUTH_MOCK

    const upstream = new Response(JSON.stringify({ code: 0, message: '登录成功', data: null }), {
      status: 200,
    })
    upstream.headers.append('content-type', 'application/json')
    upstream.headers.append('set-cookie', 'auth_token=upstream-access; Path=/; HttpOnly')
    upstream.headers.append(
      'set-cookie',
      'refresh_token=upstream-refresh; Path=/api/auth/refresh; HttpOnly',
    )

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(upstream)

    const response = await POST(
      new Request(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: 'auth_token=browser-token' },
        body: JSON.stringify(validCredentials),
      }),
    )

    expect(fetchSpy).toHaveBeenCalledTimes(1)

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/auth/login')
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=browser-token')

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ code: 0 })

    const cookies = setCookies(response)

    expect(cookies).toHaveLength(2)
    expect(cookies).toContainEqual(expect.stringContaining('auth_token=upstream-access'))
    expect(cookies).toContainEqual(expect.stringContaining('refresh_token=upstream-refresh'))
  })

  it('开启 mock 时合法请求返回 200 且 code=0', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(jsonRequest(validCredentials))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ code: 0 })
  })

  it('成功响应携带两枚 cookie，且本地 http 不带 Secure', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(jsonRequest(validCredentials))
    const cookies = setCookies(response)

    expect(cookies).toHaveLength(2)

    const access = cookies.find((value) => value.startsWith('auth_token='))
    const refresh = cookies.find((value) => value.startsWith('refresh_token='))

    expect(access).toBeDefined()
    expect(refresh).toBeDefined()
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

  it('X-Forwarded-Proto 为 https 时两枚 cookie 带 Secure', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(
      new Request(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https' },
        body: JSON.stringify(validCredentials),
      }),
    )
    const cookies = setCookies(response)

    expect(cookies).toHaveLength(2)

    for (const cookie of cookies) {
      expect(cookie).toContain('Secure')
    }
  })

  it('成功响应体为 {code, message, data:null}，只有三个键且不含 token 值', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(jsonRequest(validCredentials))
    const body = (await response.json()) as Record<string, unknown>

    expect(Object.keys(body).sort()).toEqual(['code', 'data', 'message'])
    expect(body.data).toBeNull()

    const serialized = JSON.stringify(body)

    for (const cookie of setCookies(response)) {
      const value = cookie.split(';')[0]?.split('=')[1]

      if (value) {
        expect(serialized).not.toContain(value)
      }
    }
  })
})

describe('POST /api/auth/login 分支表', () => {
  const originalMockFlag = process.env.AUTH_MOCK

  afterEach(() => {
    if (originalMockFlag === undefined) {
      delete process.env.AUTH_MOCK
    } else {
      process.env.AUTH_MOCK = originalMockFlag
    }
  })

  it('密码错误返回 401/40100 且不下发 cookie', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(jsonRequest({ email: 'user@example.com', password: 'wrongpass' }))
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(401)
    expect(body.code).toBe(40100)
    expect(setCookies(response)).toEqual([])
  })

  it('未验证邮箱返回 403/40300 且不下发 cookie', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(
      jsonRequest({ email: 'unverified@example.com', password: 'password123' }),
    )
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(403)
    expect(body.code).toBe(40300)
    expect(setCookies(response)).toEqual([])
  })

  it('锁定账号返回 423/42300 与冷却秒数', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(
      jsonRequest({ email: 'locked@example.com', password: 'password123' }),
    )
    const body = (await response.json()) as {
      code: number
      data: { retryAfterSeconds: number }
    }

    expect(response.status).toBe(423)
    expect(body.code).toBe(42300)
    expect(body.data.retryAfterSeconds).toBe(900)
    expect(setCookies(response)).toEqual([])
  })

  it('参数校验失败返回 400/40000 且字段错误指向 email', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(
      jsonRequest({ email: 'invalid@example.com', password: 'password123' }),
    )
    const body = (await response.json()) as {
      code: number
      data: { fields: Array<{ field: string; message: string }> }
    }

    expect(response.status).toBe(400)
    expect(body.code).toBe(40000)
    expect(body.data.fields).toContainEqual({ field: 'email', message: expect.any(String) })
    expect(setCookies(response)).toEqual([])
  })

  it('非 JSON 请求体被拒且不下发 cookie', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(
      new Request(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: 'email=user%40example.com&password=password123',
      }),
    )
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(400)
    expect(body.code).toBe(40000)
    expect(setCookies(response)).toEqual([])
  })

  it('GET 返回 405 且不下发 cookie', async () => {
    process.env.AUTH_MOCK = '1'

    const response = GET()

    expect(response.status).toBe(405)
    expect(setCookies(response)).toEqual([])
  })

  it('PUT / PATCH / DELETE 也是 405 + 统一错误体且不下发 cookie', async () => {
    process.env.AUTH_MOCK = '1'

    for (const handler of [PUT, PATCH, DELETE]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40000 })
      expect(setCookies(response)).toEqual([])
    }
  })

  it('媒体类型带参数时仍接受', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(
      new Request(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json; charset=utf-8' },
        body: JSON.stringify(validCredentials),
      }),
    )

    expect(response.status).toBe(200)
  })

  // `text/plain` 是 CORS 简单类型，子串匹配会让它绕过「只收 JSON」这道边界。
  it('媒体类型只是把 application/json 写进参数时仍拒绝', async () => {
    process.env.AUTH_MOCK = '1'

    const response = await POST(
      new Request(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'text/plain; profile=application/json' },
        body: JSON.stringify(validCredentials),
      }),
    )
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(400)
    expect(body.code).toBe(40000)
    expect(setCookies(response)).toEqual([])
  })
})
