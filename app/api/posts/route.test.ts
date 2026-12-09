// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DELETE, GET, PATCH, POST, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/posts'

function jsonRequest(): Request {
  return new Request(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'auth_token=browser' },
    body: JSON.stringify({ title: '北京三日', content: '# 第一天', tags: ['city-walk'] }),
  })
}

describe('POST /api/posts', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('把创建请求转发到后端 /api/posts', async () => {
    const payload = { code: 0, message: 'ok', data: { id: '9', status: 'draft' } }
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }))

    const response = await POST(jsonRequest())

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/posts')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=browser')
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(payload)
  })

  it('后端未启动时返回 502/50200', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))

    const response = await POST(jsonRequest())
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(502)
    expect(body).toMatchObject({ code: 50200, data: null })
  })

  it('PUT / PATCH / DELETE 返回 405 统一信封', async () => {
    for (const handler of [PUT, PATCH, DELETE]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40500, data: null })
      expect(typeof body.message).toBe('string')
    }
  })
})

describe('GET /api/posts', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function listRequest(query: string): Request {
    return new Request(`${ENDPOINT}${query}`, {
      method: 'GET',
      headers: { cookie: 'auth_token=browser' },
    })
  }

  it('把列表请求转发到后端并保留查询串', async () => {
    const payload = {
      code: 0,
      message: 'ok',
      data: { items: [], total: 0, page: 1, size: 12, nextCursor: null, hasMore: false },
    }
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }))

    const response = await GET(listRequest('?sort=latest&tag=food&cursor=abc&size=12'))

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe(
      'http://localhost:8081/api/posts?sort=latest&tag=food&cursor=abc&size=12',
    )
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=browser')
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(payload)
  })

  it('计数排序的页码参数同样透传', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 200 }))

    await GET(listRequest('?sort=upvotes&page=3&size=12'))

    const [url] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]
    expect(String(url)).toBe('http://localhost:8081/api/posts?sort=upvotes&page=3&size=12')
  })

  it('后端未启动时返回 502/50200', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))

    const response = await GET(listRequest('?sort=latest'))
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(502)
    expect(body).toMatchObject({ code: 50200, data: null })
  })
})
