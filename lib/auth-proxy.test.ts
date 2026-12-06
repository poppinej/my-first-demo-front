// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { forwardAuthRequest, UPSTREAM_UNAVAILABLE_MESSAGE } from './auth-proxy'

function postRequest(headers: Record<string, string> = {}): Request {
  return new Request('http://localhost:3000/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ email: 'user@example.com', password: 'password123' }),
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

describe('forwardAuthRequest', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('上游返回两枚 Set-Cookie 时两条都被回传', async () => {
    const upstream = new Response(JSON.stringify({ code: 0, message: '续期成功', data: null }), {
      status: 200,
    })
    upstream.headers.append('set-cookie', 'auth_token=new-access; Path=/; HttpOnly')
    upstream.headers.append(
      'set-cookie',
      'refresh_token=new-refresh; Path=/api/auth/refresh; HttpOnly',
    )

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(upstream)

    const response = await forwardAuthRequest(
      postRequest({ cookie: 'refresh_token=old' }),
      '/api/auth/refresh',
    )
    const cookies = setCookies(response)

    expect(response.status).toBe(200)
    expect(cookies).toHaveLength(2)
    expect(cookies.some((value) => value.startsWith('auth_token=new-access'))).toBe(true)
    expect(cookies.some((value) => value.startsWith('refresh_token=new-refresh'))).toBe(true)
  })

  it('上游的业务失败原样回传，不改写状态码与响应体', async () => {
    const payload = {
      code: 42300,
      message: '尝试次数过多，请稍后再试',
      data: { retryAfterSeconds: 900 },
    }

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 423 }),
    )

    const response = await forwardAuthRequest(postRequest(), '/api/auth/login')

    expect(response.status).toBe(423)
    await expect(response.json()).resolves.toEqual(payload)
    expect(setCookies(response)).toEqual([])
  })

  it('上游不可达时返回 502/50200、固定文案且不下发 cookie', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))

    const response = await forwardAuthRequest(postRequest(), '/api/auth/login')
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(502)
    expect(body).toMatchObject({ code: 50200, data: null, message: UPSTREAM_UNAVAILABLE_MESSAGE })
    expect(setCookies(response)).toEqual([])
  })

  it('上游超时降级 502/50200、固定文案且不下发 cookie', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new DOMException('The operation was aborted due to timeout', 'TimeoutError'),
    )

    const response = await forwardAuthRequest(
      postRequest({ cookie: 'refresh_token=old' }),
      '/api/auth/refresh',
    )
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(502)
    expect(body).toMatchObject({ code: 50200, data: null, message: UPSTREAM_UNAVAILABLE_MESSAGE })
    expect(setCookies(response)).toEqual([])
  })

  it('上游响应体读取失败时同样降级为 502/50200，且不透传 cookie', async () => {
    const broken = new Response(null, { status: 200 })
    broken.headers.append('set-cookie', 'auth_token=leaky; Path=/; HttpOnly')
    vi.spyOn(broken, 'text').mockRejectedValue(new TypeError('terminated'))

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(broken)

    const response = await forwardAuthRequest(postRequest(), '/api/auth/login')
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(502)
    expect(body).toMatchObject({ code: 50200, data: null, message: UPSTREAM_UNAVAILABLE_MESSAGE })
    expect(setCookies(response)).toEqual([])
  })

  it('把 content-type 与 X-Forwarded-Proto 一并带给上游', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":0}', { status: 200 }))

    await forwardAuthRequest(
      postRequest({ 'x-forwarded-proto': 'https', cookie: 'auth_token=abc' }),
      '/api/auth/login',
    )

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]
    const forwarded = new Headers(init.headers)

    expect(String(url)).toBe('http://localhost:8081/api/auth/login')
    expect(forwarded.get('content-type')).toBe('application/json')
    expect(forwarded.get('x-forwarded-proto')).toBe('https')
    expect(forwarded.get('cookie')).toBe('auth_token=abc')
  })

  /**
   * 回归：GET 转发不能带 body。
   *
   * 真实 fetch 对 GET/HEAD 携带 body 直接抛 TypeError，被 catch 吃掉后
   * `/api/auth/me` 会恒定返回 502；单测 mock 掉 fetch 时看不到，必须断言 init。
   */
  it('GET 转发不向上游发送 body', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":40100}', { status: 401 }))

    await forwardAuthRequest(new Request('http://localhost:3000/api/auth/me'), '/api/auth/me')

    const [, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
  })

  it('POST 原样转发请求体', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":0}', { status: 200 }))

    await forwardAuthRequest(postRequest(), '/api/auth/login')

    const [, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(init.body).toBe(JSON.stringify({ email: 'user@example.com', password: 'password123' }))
  })
})
