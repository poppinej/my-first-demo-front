// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

const cookieState = vi.hoisted(() => ({ token: undefined as string | undefined }))

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'auth_token' && cookieState.token ? { name, value: cookieState.token } : undefined,
  }),
}))

import { getProfileView } from './profile'

const PROFILE = {
  id: 'user-1',
  email: 'traveler@example.com',
  nickname: '山野旅人',
  avatarUrl: 'https://cdn.example.com/a.png',
  bio: '走走停停',
  interests: ['food', 'nature'],
  createdAt: '2026-12-01T00:00:00.000Z',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

describe('getProfileView', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    cookieState.token = undefined
  })

  it('无 auth_token 时不请求后端，返回 unauthorized', async () => {
    cookieState.token = undefined

    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    await expect(getProfileView()).resolves.toEqual({ state: 'unauthorized' })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('401 / 403 / 423 一律归为 unauthorized', async () => {
    cookieState.token = 'access-expired'

    const statuses = [401, 403, 423]
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    for (const status of statuses) {
      fetchSpy.mockResolvedValueOnce(
        jsonResponse({ code: status * 100, message: '失败', data: null }, status),
      )
    }

    for (const status of statuses) {
      await expect(getProfileView(), `HTTP ${status}`).resolves.toEqual({ state: 'unauthorized' })
    }

    expect(fetchSpy).toHaveBeenCalledTimes(statuses.length)
  })

  it('502 归为 unavailable 且带可展示文案', async () => {
    cookieState.token = 'access-abc'

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ code: 50200, message: '后端不可用', data: null }, 502),
    )

    const view = await getProfileView()

    expect(view.state).toBe('unavailable')
    expect(view.state === 'unavailable' && view.message.length).toBeGreaterThan(0)
  })

  it('网络失败与超时都归为 unavailable，文案为无法连接到后端服务', async () => {
    cookieState.token = 'access-abc'

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))
    await expect(getProfileView()).resolves.toEqual({
      state: 'unavailable',
      message: '无法连接到后端服务',
    })

    vi.mocked(globalThis.fetch).mockRejectedValue(
      new DOMException('The operation was aborted', 'TimeoutError'),
    )
    await expect(getProfileView()).resolves.toEqual({
      state: 'unavailable',
      message: '无法连接到后端服务',
    })
  })

  it('200 且 code=0 时返回 ready 与七键资料', async () => {
    cookieState.token = 'access-abc'

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ code: 0, message: 'ok', data: PROFILE }))

    const view = await getProfileView()

    expect(view).toEqual({ state: 'ready', profile: PROFILE })

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(String(url)).toBe('http://localhost:8081/api/me/profile')
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=access-abc')
    expect(init.cache).toBe('no-store')
  })

  it('未设置的昵称、头像与简介按 null 返回，兴趣为空数组', async () => {
    cookieState.token = 'access-abc'

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        code: 0,
        message: 'ok',
        data: { ...PROFILE, nickname: null, avatarUrl: null, bio: null, interests: [] },
      }),
    )

    const view = await getProfileView()

    expect(view).toEqual({
      state: 'ready',
      profile: { ...PROFILE, nickname: null, avatarUrl: null, bio: null, interests: [] },
    })
  })

  it('响应形状不完整时按 unavailable 处理，不把半截数据交给页面', async () => {
    cookieState.token = 'access-abc'

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ code: 0, message: 'ok', data: { nickname: '只有昵称' } }),
    )

    const view = await getProfileView()

    expect(view.state).toBe('unavailable')
  })
})
