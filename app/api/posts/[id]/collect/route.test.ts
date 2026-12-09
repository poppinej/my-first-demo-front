// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DELETE, GET, PATCH, POST, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/posts/7/collect'

function context(id = '7'): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) }
}

describe('/api/posts/[id]/collect 代理', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('POST 转发到后端同路径并带走 cookie，且不带请求体', async () => {
    const payload = { code: 0, message: 'ok', data: { collectCount: 1, userCollected: true } }
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }))

    const response = await POST(
      new Request(ENDPOINT, { method: 'POST', headers: { cookie: 'auth_token=browser' } }),
      context('12'),
    )

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/posts/12/collect')
    expect(init.method).toBe('POST')
    expect(init.body).toBeUndefined()
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=browser')
    expect(response.status).toBe(200)
  })

  it('GET / PUT / PATCH / DELETE 返回 405 统一信封', async () => {
    for (const handler of [GET, PUT, PATCH, DELETE]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40500, data: null })
    }
  })
})
