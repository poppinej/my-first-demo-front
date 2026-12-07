// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DELETE, GET, OPTIONS, PATCH, POST, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/auth/verify/confirm'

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

describe('POST /api/auth/verify/confirm', () => {
  const originalMockFlag = process.env.AUTH_MOCK

  afterEach(() => {
    vi.restoreAllMocks()

    if (originalMockFlag === undefined) {
      delete process.env.AUTH_MOCK
    } else {
      process.env.AUTH_MOCK = originalMockFlag
    }
  })

  it('转发到后端，原样回传状态码与响应体', async () => {
    delete process.env.AUTH_MOCK

    const payload = { code: 40000, message: '验证码不正确或已过期', data: null }
    const upstream = new Response(JSON.stringify(payload), { status: 400 })
    upstream.headers.append('content-type', 'application/json')
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(upstream)

    const requestBody = { email: 'a@example.com', code: '123456' }
    const response = await POST(jsonRequest(requestBody))

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/auth/verify/confirm')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify(requestBody))
    expect(new Headers(init.headers).get('content-type')).toContain('application/json')
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual(payload)
  })

  it('开启 AUTH_MOCK 时仍转发到后端，不返回 mock 响应', async () => {
    process.env.AUTH_MOCK = '1'

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":40000}', { status: 400 }))

    const response = await POST(jsonRequest({ email: 'a@example.com', code: '123456' }))

    const [url] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/auth/verify/confirm')
    expect(response.status).toBe(400)
  })

  it('GET / OPTIONS / PUT / PATCH / DELETE 返回 405/40500 且不下发 cookie', async () => {
    for (const handler of [GET, OPTIONS, PUT, PATCH, DELETE]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40500, data: null })
      expect(setCookies(response)).toEqual([])
    }
  })
})
