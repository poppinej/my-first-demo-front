// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DELETE, GET, POST, PATCH, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/comments/c1'

function context(commentId = 'c1'): { params: Promise<{ commentId: string }> } {
  return { params: Promise.resolve({ commentId }) }
}

describe('/api/comments/[commentId] 代理', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('DELETE 转发到后端同路径并带走 cookie，且不带请求体', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":0,"message":"ok","data":null}', { status: 200 }))

    const response = await DELETE(
      new Request(ENDPOINT, { method: 'DELETE', headers: { cookie: 'auth_token=browser' } }),
      context('c9'),
    )

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/comments/c9')
    expect(init.method).toBe('DELETE')
    expect(init.body).toBeUndefined()
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=browser')
    expect(response.status).toBe(200)
  })

  it('GET / POST / PUT / PATCH 返回 405 统一信封', async () => {
    for (const handler of [GET, POST, PUT, PATCH]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40500, data: null })
    }
  })
})
