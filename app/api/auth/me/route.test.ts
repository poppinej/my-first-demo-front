// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DELETE, GET, PATCH, POST, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/auth/me'

function setCookies(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }

  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie()
  }

  const single = response.headers.get('set-cookie')

  return single ? [single] : []
}

describe('GET /api/auth/me', () => {
  const originalMockFlag = process.env.AUTH_MOCK

  afterEach(() => {
    vi.restoreAllMocks()

    if (originalMockFlag === undefined) {
      delete process.env.AUTH_MOCK
    } else {
      process.env.AUTH_MOCK = originalMockFlag
    }
  })

  it('转发到后端 /me，原样回传状态码与响应体', async () => {
    delete process.env.AUTH_MOCK

    const payload = { code: 0, message: 'ok', data: { id: '1', email: 'user@example.com' } }
    const upstream = new Response(JSON.stringify(payload), { status: 200 })
    upstream.headers.append('content-type', 'application/json')

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(upstream)

    const response = await GET(
      new Request(ENDPOINT, { method: 'GET', headers: { cookie: 'auth_token=browser' } }),
    )

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/auth/me')
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=browser')
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(payload)
  })

  it('上游 401 的清除型 Set-Cookie 原样回传', async () => {
    const upstream = new Response(JSON.stringify({ code: 40100, message: '', data: null }), {
      status: 401,
    })
    upstream.headers.append('set-cookie', 'auth_token=; Path=/; Max-Age=0; HttpOnly')

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(upstream)

    const response = await GET(new Request(ENDPOINT, { method: 'GET' }))

    expect(response.status).toBe(401)
    expect(setCookies(response)).toHaveLength(1)
    expect(setCookies(response)[0]).toContain('Max-Age=0')
  })

  it('开启 AUTH_MOCK 时仍转发到后端', async () => {
    process.env.AUTH_MOCK = '1'

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":40100}', { status: 401 }))

    await GET(new Request(ENDPOINT, { method: 'GET' }))

    const [url] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/auth/me')
  })

  it('POST / PUT / PATCH / DELETE 返回 405/40500 且不下发 cookie', async () => {
    for (const handler of [POST, PUT, PATCH, DELETE]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40500, data: null })
      expect(setCookies(response)).toEqual([])
    }
  })
})
