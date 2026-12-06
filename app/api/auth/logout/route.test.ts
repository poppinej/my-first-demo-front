// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DELETE, GET, PATCH, POST, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/auth/logout'

function setCookies(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }

  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie()
  }

  const single = response.headers.get('set-cookie')

  return single ? [single] : []
}

describe('POST /api/auth/logout', () => {
  const originalMockFlag = process.env.AUTH_MOCK

  afterEach(() => {
    vi.restoreAllMocks()

    if (originalMockFlag === undefined) {
      delete process.env.AUTH_MOCK
    } else {
      process.env.AUTH_MOCK = originalMockFlag
    }
  })

  it('转发到后端登出端点，并回传两枚清除型 Set-Cookie', async () => {
    delete process.env.AUTH_MOCK

    const upstream = new Response(JSON.stringify({ code: 0, message: '已退出', data: null }), {
      status: 200,
    })
    upstream.headers.append('content-type', 'application/json')
    upstream.headers.append('set-cookie', 'auth_token=; Path=/; Max-Age=0; HttpOnly')
    upstream.headers.append(
      'set-cookie',
      'refresh_token=; Path=/api/auth/refresh; Max-Age=0; HttpOnly',
    )

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(upstream)

    const response = await POST(
      new Request(ENDPOINT, {
        method: 'POST',
        headers: { cookie: 'refresh_token=old', 'x-forwarded-proto': 'https' },
      }),
    )

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]
    const forwarded = new Headers(init.headers)

    expect(String(url)).toBe('http://localhost:8081/api/auth/logout')
    expect(forwarded.get('cookie')).toBe('refresh_token=old')
    expect(forwarded.get('x-forwarded-proto')).toBe('https')
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ code: 0 })
    expect(setCookies(response)).toHaveLength(2)
    for (const cookie of setCookies(response)) {
      expect(cookie).toContain('Max-Age=0')
    }
  })

  it('开启 AUTH_MOCK 时仍转发，不返回本地 mock 响应', async () => {
    process.env.AUTH_MOCK = '1'

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":0}', { status: 200 }))

    await POST(new Request(ENDPOINT, { method: 'POST' }))

    const [url] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/auth/logout')
  })

  it('GET / PUT / PATCH / DELETE 返回 405/40500 且不下发 cookie', async () => {
    for (const handler of [GET, PUT, PATCH, DELETE]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40500, data: null })
      expect(setCookies(response)).toEqual([])
    }
  })
})
