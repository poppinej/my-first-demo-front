// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { GET, PATCH, POST, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/me/profile'

function putRequest(): Request {
  return new Request(ENDPOINT, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', cookie: 'auth_token=browser' },
    body: JSON.stringify({ nickname: '山野旅人', avatarUrl: null, bio: null, interests: ['food'] }),
  })
}

describe('PUT /api/me/profile', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('把全量更新请求转发到后端 /api/me/profile', async () => {
    const payload = { code: 0, message: 'ok', data: { id: '1', nickname: '山野旅人' } }
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }))

    const response = await PUT(putRequest())

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/me/profile')
    expect(init.method).toBe('PUT')
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=browser')
    expect(new Headers(init.headers).get('content-type')).toBe('application/json')
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(payload)
  })

  it('后端未启动时返回 502/50200', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))

    const response = await PUT(putRequest())
    const body = (await response.json()) as Record<string, unknown>

    expect(response.status).toBe(502)
    expect(body).toMatchObject({ code: 50200, data: null })
  })

  it('GET / POST / PATCH 返回 405 统一信封', async () => {
    for (const handler of [GET, POST, PATCH]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40500, data: null })
      expect(typeof body.message).toBe('string')
    }
  })
})
