// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { sessionFetch } from './session-client'

const REFRESH_URL = '/api/auth/refresh'

function textResponse(body: string, status: number): Response {
  return new Response(body, { status })
}

describe('sessionFetch', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('401 后续期成功时重放原请求恰好一次', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(textResponse('{"code":40100}', 401))
      .mockResolvedValueOnce(textResponse('{"code":0}', 200))
      .mockResolvedValueOnce(textResponse('{"code":0,"data":{}}', 200))

    const response = await sessionFetch('/api/auth/me')

    expect(response.status).toBe(200)
    expect(fetchSpy).toHaveBeenCalledTimes(3)

    const [firstUrl] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]
    const [refreshUrl, refreshInit] = fetchSpy.mock.calls[1] as [string | URL, RequestInit]
    const [replayUrl] = fetchSpy.mock.calls[2] as [string | URL, RequestInit]

    expect(String(firstUrl)).toBe('/api/auth/me')
    expect(String(refreshUrl)).toBe(REFRESH_URL)
    expect(refreshInit).toMatchObject({ method: 'POST' })
    expect(String(replayUrl)).toBe('/api/auth/me')
  })

  it('续期返回 401 时不重放，原 401 原样返回', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(textResponse('{"code":40100}', 401))
      .mockResolvedValueOnce(textResponse('{"code":40100}', 401))

    const response = await sessionFetch('/api/auth/me')

    expect(response.status).toBe(401)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(String(fetchSpy.mock.calls[1][0])).toBe(REFRESH_URL)
  })

  it('三个并发 401 只发起一次续期，三个请求各自重放一次', async () => {
    let refreshCalls = 0
    const attempts = new Map<string, number>()

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input)

        if (url === REFRESH_URL) {
          refreshCalls += 1
          // 拉长续期窗口，确保三个 401 落在同一次进行中的请求里。
          await new Promise((resolve) => setTimeout(resolve, 10))
          return textResponse('{"code":0}', 200)
        }

        const attempt = (attempts.get(url) ?? 0) + 1
        attempts.set(url, attempt)

        return attempt === 1
          ? textResponse('{"code":40100}', 401)
          : textResponse('{"code":0,"data":{}}', 200)
      })

    const responses = await Promise.all([
      sessionFetch('/api/auth/me'),
      sessionFetch('/api/auth/posts'),
      sessionFetch('/api/auth/profile'),
    ])

    expect(responses.map((response) => response.status)).toEqual([200, 200, 200])
    expect(refreshCalls).toBe(1)

    const refreshRequests = fetchSpy.mock.calls.filter(([input]) => String(input) === REFRESH_URL)

    expect(refreshRequests).toHaveLength(1)
    expect(fetchSpy).toHaveBeenCalledTimes(7)
  })

  it('refreshOn401: false 时完全不调用续期端点', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(textResponse('{"code":40100}', 401))

    const response = await sessionFetch('/api/auth/logout', {
      method: 'POST',
      refreshOn401: false,
    })

    expect(response.status).toBe(401)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(String(fetchSpy.mock.calls[0][0])).toBe('/api/auth/logout')
  })
})
