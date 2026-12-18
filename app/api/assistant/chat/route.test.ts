// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DELETE, GET, PATCH, POST, PUT } from './route'

const ENDPOINT = 'http://localhost:3000/api/assistant/chat'

function setCookies(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }

  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie()
  }

  const single = response.headers.get('set-cookie')

  return single ? [single] : []
}

function chatRequest(content = '你好'): Request {
  return new Request(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'auth_token=browser' },
    body: JSON.stringify({ content }),
  })
}

describe('POST /api/assistant/chat', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('转发到后端 /api/assistant/chat 并返回流式响应', async () => {
    const encoder = new TextEncoder()
    const upstreamBody = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"type":"meta","conversationId":"c1"}\n\n'))
      },
    })
    const upstream = new Response(upstreamBody, {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    })
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(upstream)

    const response = await POST(chatRequest())

    const [url, init] = fetchSpy.mock.calls[0] as [string | URL, RequestInit]
    const forwarded = new Headers(init.headers)

    expect(String(url)).toBe('http://localhost:8081/api/assistant/chat')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ content: '你好' }))
    expect(forwarded.get('cookie')).toBe('auth_token=browser')
    expect(forwarded.get('content-type')).toBe('application/json')

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/event-stream; charset=utf-8')
    expect(response.headers.get('cache-control')).toBe('no-cache, no-transform')
    expect(response.headers.get('x-accel-buffering')).toBe('no')

    const reader = response.body?.getReader()
    expect(reader).toBeDefined()

    const first = await Promise.race([
      reader!.read(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('等待流首块超时：疑似被整体缓冲')), 300),
      ),
    ])

    expect(new TextDecoder().decode(first.value)).toContain('"conversationId":"c1"')
    await reader!.cancel()
  })

  it('上游返回 JSON 错误时原样回传状态码与正文', async () => {
    const payload = { code: 40000, message: '内容不能为空', data: null }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      }),
    )

    const response = await POST(chatRequest(''))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual(payload)
  })

  it('GET / PUT / PATCH / DELETE 返回 405/40500 且不下发 cookie', async () => {
    for (const handler of [GET, PUT, PATCH, DELETE]) {
      const response = handler()
      const body = (await response.json()) as Record<string, unknown>

      expect(response.status).toBe(405)
      expect(body).toMatchObject({ code: 40500, data: null })
      expect(setCookies(response)).toEqual([])
    }
  })
})
