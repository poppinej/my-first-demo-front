// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DELETE, GET, PATCH, POST, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/posts/7'

function context(id = '7'): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) }
}

describe('/api/posts/[id] 代理', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('PATCH 转发到后端同路径并保留请求体', async () => {
    const payload = { code: 0, message: 'ok', data: { id: '7', title: '改过的标题' } }
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }))

    const body = JSON.stringify({ title: '改过的标题', coverImage: null })
    const response = await PATCH(
      new Request(ENDPOINT, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: 'auth_token=browser' },
        body,
      }),
      context(),
    )

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/posts/7')
    expect(init.method).toBe('PATCH')
    expect(init.body).toBe(body)
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=browser')
    expect(response.status).toBe(200)
  })

  it('DELETE 转发到后端同路径且不带请求体', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":0,"message":"ok","data":null}', { status: 200 }))

    const response = await DELETE(
      new Request(ENDPOINT, { method: 'DELETE', headers: { cookie: 'auth_token=browser' } }),
      context('12'),
    )

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/posts/12')
    expect(init.method).toBe('DELETE')
    expect(init.body).toBeUndefined()
    expect(response.status).toBe(200)
  })

  it('GET / POST / PUT 返回 405 统一信封', async () => {
    for (const handler of [GET, POST, PUT]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40500, data: null })
    }
  })
})
