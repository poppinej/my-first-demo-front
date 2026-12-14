// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

const cookieState = vi.hoisted(() => ({ token: undefined as string | undefined }))

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'auth_token' && cookieState.token ? { name, value: cookieState.token } : undefined,
  }),
}))

import { getCurrentUser } from './session'

const USER = {
  id: 'user-1',
  email: 'traveler@example.com',
  nickname: null,
  status: 'active',
  createdAt: '2026-12-01T00:00:00.000Z',
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  const response = new Response(JSON.stringify(body), { status })

  for (const [key, value] of Object.entries(headers)) {
    response.headers.append(key, value)
  }

  return response
}

describe('getCurrentUser', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    cookieState.token = undefined
  })

  it('无 auth_token 时不请求后端，直接返回 null', async () => {
    cookieState.token = undefined

    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    await expect(getCurrentUser()).resolves.toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('把 auth_token 原样转发给后端 /me，200 时只返回 id、email 与 nickname', async () => {
    cookieState.token = 'access-abc'

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ code: 0, message: 'ok', data: USER }))

    await expect(getCurrentUser()).resolves.toEqual({
      id: 'user-1',
      email: 'traveler@example.com',
      nickname: null,
    })

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]
    const forwarded = new Headers(init.headers)

    expect(String(url)).toBe('http://localhost:8081/api/auth/me')
    expect(forwarded.get('cookie')).toBe('auth_token=access-abc')
    expect(init.cache).toBe('no-store')
  })

  it('账号设置过昵称时返回该昵称', async () => {
    cookieState.token = 'access-abc'

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ code: 0, message: 'ok', data: { ...USER, nickname: '山野旅人' } }),
    )

    await expect(getCurrentUser()).resolves.toEqual({
      id: 'user-1',
      email: 'traveler@example.com',
      nickname: '山野旅人',
    })
  })

  it('401 / 403 / 423 / 502 一律按未登录返回 null', async () => {
    cookieState.token = 'access-expired'

    const statuses = [401, 403, 423, 502]

    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    for (const status of statuses) {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({ code: status * 100, message: '失败', data: null }, status),
      )
    }

    for (const status of statuses) {
      await expect(getCurrentUser(), `HTTP ${status}`).resolves.toBeNull()
    }

    expect(fetchSpy).toHaveBeenCalledTimes(statuses.length)
  })

  it('上游 Set-Cookie 不进入返回值：结果只有 id、email 与 nickname', async () => {
    cookieState.token = 'access-abc'

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ code: 0, message: 'ok', data: USER }, 200, {
        'content-type': 'application/json',
        'set-cookie': 'auth_token=; Path=/; Max-Age=0; HttpOnly',
      }),
    )

    await expect(getCurrentUser()).resolves.toStrictEqual({
      id: 'user-1',
      email: 'traveler@example.com',
      nickname: null,
    })
  })

  it('两个不同 cookie 不共享结果：各自用自己的 token 请求', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    cookieState.token = 'token-a'
    fetchSpy.mockResolvedValueOnce(
      jsonResponse({ code: 0, message: 'ok', data: { ...USER, id: 'a', email: 'a@example.com' } }),
    )
    await expect(getCurrentUser()).resolves.toStrictEqual({
      id: 'a',
      email: 'a@example.com',
      nickname: null,
    })

    cookieState.token = 'token-b'
    fetchSpy.mockResolvedValueOnce(
      jsonResponse({ code: 0, message: 'ok', data: { ...USER, id: 'b', email: 'b@example.com' } }),
    )
    await expect(getCurrentUser()).resolves.toStrictEqual({
      id: 'b',
      email: 'b@example.com',
      nickname: null,
    })

    expect(fetchSpy).toHaveBeenCalledTimes(2)

    const secondHeaders = new Headers(fetchSpy.mock.calls[1][1]?.headers)

    expect(secondHeaders.get('cookie')).toBe('auth_token=token-b')
  })
})
