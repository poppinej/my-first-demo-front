// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { forwardBackendRequest, UPSTREAM_UNAVAILABLE_MESSAGE } from './backend-proxy'

function postRequest(headers: Record<string, string> = {}): Request {
  return new Request('http://localhost:3000/api/posts', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ title: '北京三日', content: '# 第一天' }),
  })
}

describe('forwardBackendRequest', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('把方法、请求体、cookie 与 content-type 转发到指定后端路径', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":0}', { status: 200 }))

    await forwardBackendRequest(postRequest({ cookie: 'auth_token=abc' }), '/api/posts')

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]
    const forwarded = new Headers(init.headers)

    expect(String(url)).toBe('http://localhost:8081/api/posts')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ title: '北京三日', content: '# 第一天' }))
    expect(forwarded.get('content-type')).toBe('application/json')
    expect(forwarded.get('cookie')).toBe('auth_token=abc')
  })

  it('GET 转发不向上游发送 body', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":0}', { status: 200 }))

    await forwardBackendRequest(new Request('http://localhost:3000/api/posts/7'), '/api/posts/7')

    const [, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
  })

  it('上游业务失败原样回传状态码与响应体', async () => {
    const payload = { code: 40301, message: '无权操作该帖子', data: null }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 403 }),
    )

    const response = await forwardBackendRequest(postRequest(), '/api/posts')

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual(payload)
  })

  it('上游不可达时返回 502/50200 与统一信封', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))

    const response = await forwardBackendRequest(postRequest(), '/api/posts')
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(502)
    expect(body).toEqual({ code: 50200, message: UPSTREAM_UNAVAILABLE_MESSAGE, data: null })
  })

  it('可替换降级文案，认证端点因此保持原有提示', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))

    const response = await forwardBackendRequest(postRequest(), '/api/posts', {
      unavailableMessage: '上游没起来',
    })
    const body = (await response.json()) as Record<string, unknown>

    expect(body.message).toBe('上游没起来')
  })
})
