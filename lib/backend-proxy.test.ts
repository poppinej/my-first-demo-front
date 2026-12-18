// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  forwardBackendRequest,
  forwardBackendStream,
  UPSTREAM_UNAVAILABLE_MESSAGE,
} from './backend-proxy'

function postRequest(headers: Record<string, string> = {}): Request {
  return new Request('http://localhost:3000/api/posts', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ title: '北京三日', content: '# 第一天' }),
  })
}

function chatRequest(headers: Record<string, string> = {}): Request {
  return new Request('http://localhost:3000/api/assistant/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ content: '你好' }),
  })
}

function setCookies(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }

  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie()
  }

  const single = response.headers.get('set-cookie')

  return single ? [single] : []
}

/** 构造一个首块可读、但尚未关闭的 SSE 上游响应。 */
function openStreamResponse(): {
  upstream: Response
  push: (chunk: string) => void
} {
  const encoder = new TextEncoder()
  let controller: ReadableStreamDefaultController<Uint8Array> | null = null
  const body = new ReadableStream<Uint8Array>({
    start(current) {
      controller = current
    },
  })
  const upstream = new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
  })

  return {
    upstream,
    push: (chunk) => controller?.enqueue(encoder.encode(chunk)),
  }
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

describe('forwardBackendStream', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('SSE 2xx 响应直接透传流，不等待上游关闭', async () => {
    const { upstream, push } = openStreamResponse()
    push('data: {"type":"meta","conversationId":"c1"}\n\n')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(upstream)

    const response = await forwardBackendStream(chatRequest(), '/api/assistant/chat')

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/event-stream; charset=utf-8')
    expect(response.headers.get('cache-control')).toBe('no-cache, no-transform')
    expect(response.headers.get('x-accel-buffering')).toBe('no')

    const reader = response.body?.getReader()
    expect(reader).toBeDefined()

    const first = await Promise.race([
      reader!.read(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('等待 SSE 首块超时：疑似被整体缓冲')), 300),
      ),
    ])

    expect(new TextDecoder().decode(first.value)).toContain('"conversationId":"c1"')
    await reader!.cancel()
  })

  it('转发 content-type、cookie、x-forwarded-proto 与请求体', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('data: {"type":"done"}\n\n', {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
      }),
    )

    await forwardBackendStream(
      chatRequest({ cookie: 'auth_token=abc', 'x-forwarded-proto': 'https' }),
      '/api/assistant/chat',
    )

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]
    const forwarded = new Headers(init.headers)

    expect(String(url)).toBe('http://localhost:8081/api/assistant/chat')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ content: '你好' }))
    expect(init.cache).toBe('no-store')
    expect(forwarded.get('content-type')).toBe('application/json')
    expect(forwarded.get('cookie')).toBe('auth_token=abc')
    expect(forwarded.get('x-forwarded-proto')).toBe('https')
  })

  it('透传 request.signal 且不套用 5 秒超时', async () => {
    const controller = new AbortController()
    const request = new Request('http://localhost:3000/api/assistant/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: '你好' }),
      signal: controller.signal,
    })
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('data: {"type":"done"}\n\n', {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
      }),
    )

    await forwardBackendStream(request, '/api/assistant/chat')

    const [, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]

    expect(init.signal).toBe(request.signal)
    controller.abort()
    expect(init.signal?.aborted).toBe(true)
  })

  it('非 SSE 响应原样透传状态、content-type、正文与 set-cookie', async () => {
    const payload = { code: 50300, message: 'AI 助手暂时不可用，请稍后再试', data: null }
    const upstream = new Response(JSON.stringify(payload), {
      status: 503,
      headers: { 'content-type': 'application/json' },
    })
    upstream.headers.append('set-cookie', 'auth_token=next; Path=/; HttpOnly')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(upstream)

    const response = await forwardBackendStream(chatRequest(), '/api/assistant/chat')

    expect(response.status).toBe(503)
    expect(response.headers.get('content-type')).toBe('application/json')
    expect(setCookies(response)).toEqual(['auth_token=next; Path=/; HttpOnly'])
    await expect(response.json()).resolves.toEqual(payload)
  })

  it('2xx 但非 SSE 的响应按文本原样透传', async () => {
    const payload = { code: 0, message: 'ok', data: { ok: true } }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )

    const response = await forwardBackendStream(chatRequest(), '/api/assistant/chat')

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/json')
    await expect(response.json()).resolves.toEqual(payload)
  })

  it('上游不可达时返回 502/50200 与统一信封', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))

    const response = await forwardBackendStream(chatRequest(), '/api/assistant/chat')

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toEqual({
      code: 50200,
      message: UPSTREAM_UNAVAILABLE_MESSAGE,
      data: null,
    })
  })
})
