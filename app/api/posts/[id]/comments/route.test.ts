// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DELETE, GET, PATCH, POST, PUT } from './route'

function context(id = '7'): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) }
}

describe('/api/posts/[id]/comments 代理', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('GET 透传 page / size 查询参数与 cookie', async () => {
    const payload = { code: 0, message: 'ok', data: { items: [], page: 2, size: 20, total: 25 } }
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }))

    const response = await GET(
      new Request('http://localhost:3000/api/posts/7/comments?page=2&size=20', {
        headers: { cookie: 'auth_token=browser' },
      }),
      context(),
    )

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/posts/7/comments?page=2&size=20')
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=browser')
    expect(response.status).toBe(200)
  })

  it('POST 转发请求体到后端同路径', async () => {
    const payload = { code: 0, message: 'ok', data: { id: 'c1', content: '写得很清楚' } }
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }))

    const body = JSON.stringify({ content: '写得很清楚' })
    const response = await POST(
      new Request('http://localhost:3000/api/posts/7/comments', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: 'auth_token=browser' },
        body,
      }),
      context(),
    )

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/posts/7/comments')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(body)
    expect(response.status).toBe(200)
  })

  it('PUT / PATCH / DELETE 返回 405 统一信封', async () => {
    for (const handler of [PUT, PATCH, DELETE]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40500, data: null })
    }
  })
})
