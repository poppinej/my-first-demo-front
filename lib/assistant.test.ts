// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, type AssistantStreamEvent } from '@/lib/api'

import {
  getLatestAssistantConversation,
  parseAssistantStream,
  sendAssistantChat,
} from './assistant'

function streamOf(chunks: Array<string | Uint8Array>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()

  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk)
      }
      controller.close()
    },
  })
}

function indexOfBytes(haystack: Uint8Array, needle: Uint8Array): number {
  outer: for (let i = 0; i <= haystack.length - needle.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) {
        continue outer
      }
    }
    return i
  }

  throw new Error('未找到目标字节序列')
}

async function collect(chunks: Array<string | Uint8Array>): Promise<AssistantStreamEvent[]> {
  const events: AssistantStreamEvent[] = []

  await parseAssistantStream(streamOf(chunks), (event) => events.push(event))

  return events
}

function sseResponse(events: unknown[]): Response {
  const body = events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('')

  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/event-stream; charset=utf-8' },
  })
}

describe('parseAssistantStream', () => {
  it('按 UTF-8 流式解码跨块的多字节字符，并按序回调事件', async () => {
    const encoder = new TextEncoder()
    const payload = [
      'data: {"type":"meta","conversationId":"c1"}\n\n',
      'data: {"type":"delta","content":"你好，北京"}\n\n',
      'data: {"type":"done","conversationId":"c1","messageId":"m1"}\n\n',
    ].join('')
    const bytes = encoder.encode(payload)
    const splitAt = indexOfBytes(bytes, encoder.encode('你')) + 1

    const events = await collect([bytes.slice(0, splitAt), bytes.slice(splitAt)])

    expect(events.map((event) => event.type)).toEqual(['meta', 'delta', 'done'])
    expect(events[1]).toEqual({ type: 'delta', content: '你好，北京' })
  })

  it('统一 \\r\\n 与 \\r 行尾，合并多行 data 并忽略注释与未知字段', async () => {
    const events = await collect([
      ': keep-alive\r\n',
      'event: message\r\n',
      'retry: 1000\r\n',
      'data: {"type":"meta",\r\n',
      'data: "conversationId":"c1"}\r\n',
      '\r\n',
      'data: {"type":"delta","content":"第一段"}\r\r',
      'data: {"type":"delta","content":"第二段"}\n\n',
      'data: {"type":"done","conversationId":"c1","messageId":"m1"}\r\n\r\n',
    ])

    expect(events).toEqual([
      { type: 'meta', conversationId: 'c1' },
      { type: 'delta', content: '第一段' },
      { type: 'delta', content: '第二段' },
      { type: 'done', conversationId: 'c1', messageId: 'm1' },
    ])
  })

  it('忽略未知事件类型与无法解析的事件块', async () => {
    const events = await collect([
      'data: {"type":"ping","content":"?"}\n\n',
      'data: not-json\n\n',
      ': just a comment\n\n',
      'data: {"type":"delta","content":"ok"}\n\n',
      'data: {"type":"error","code":50300,"message":"AI 助手暂时不可用，请稍后再试"}\n\n',
    ])

    expect(events).toEqual([
      { type: 'delta', content: 'ok' },
      { type: 'error', code: 50300, message: 'AI 助手暂时不可用，请稍后再试' },
    ])
  })

  it('流结束仍未收到 done 或 error 时视为异常中断', async () => {
    const events: AssistantStreamEvent[] = []
    const stream = streamOf([
      'data: {"type":"meta","conversationId":"c1"}\n\n',
      'data: {"type":"delta","content":"半截回复"}\n\n',
    ])

    const error = await parseAssistantStream(stream, (event) => events.push(event)).catch(
      (reason: unknown) => reason,
    )

    expect(events.map((event) => event.type)).toEqual(['meta', 'delta'])
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toContain('中断')
  })
})

describe('sendAssistantChat', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('POST 同源地址：新会话省略 conversationId，并按序回调事件', async () => {
    const fetchMock = vi.fn(async () =>
      sseResponse([
        { type: 'meta', conversationId: 'c1' },
        { type: 'delta', content: '你好' },
        { type: 'done', conversationId: 'c1', messageId: 'm1' },
      ]),
    )
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()
    const events: AssistantStreamEvent[] = []

    await sendAssistantChat(
      { conversationId: null, content: '你好', signal: controller.signal },
      (event) => events.push(event),
    )

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]

    expect(url).toBe('/api/assistant/chat')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('content-type')).toBe('application/json')
    expect(init.signal).toBe(controller.signal)
    expect(JSON.parse(String(init.body))).toEqual({ content: '你好' })
    expect(JSON.parse(String(init.body))).not.toHaveProperty('conversationId')
    expect(events.map((event) => event.type)).toEqual(['meta', 'delta', 'done'])
  })

  it('续接会话时请求体携带 conversationId', async () => {
    const fetchMock = vi.fn(async () =>
      sseResponse([{ type: 'done', conversationId: 'c1', messageId: 'm2' }]),
    )
    vi.stubGlobal('fetch', fetchMock)

    await sendAssistantChat({ conversationId: 'c1', content: '继续' }, () => {})

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]

    expect(JSON.parse(String(init.body))).toEqual({ conversationId: 'c1', content: '继续' })
  })

  it('非 2xx 响应优先使用信封 message 抛出 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ code: 40000, message: '消息不能为空', data: null }), {
            status: 400,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    )

    const error = await sendAssistantChat({ content: ' ' }, () => {}).catch(
      (reason: unknown) => reason,
    )

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toBe('消息不能为空')
    expect((error as ApiError).code).toBe(40000)
  })

  it('非 2xx 且响应体不可解析时使用通用文案', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Bad Gateway', { status: 502 })),
    )

    const error = await sendAssistantChat({ content: '你好' }, () => {}).catch(
      (reason: unknown) => reason,
    )

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toBe('请求失败，请稍后再试')
  })

  it('2xx 但 content-type 不是 text/event-stream 时报错', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('{"code":0,"data":{}}', {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    )

    await expect(sendAssistantChat({ content: '你好' }, () => {})).rejects.toBeInstanceOf(ApiError)
  })

  it('网络异常归一化为可读 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed')
      }),
    )

    const error = await sendAssistantChat({ content: '你好' }, () => {}).catch(
      (reason: unknown) => reason,
    )

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toContain('网络')
  })

  it('流在 done/error 之前结束时抛出可读的中断错误', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        sseResponse([
          { type: 'meta', conversationId: 'c1' },
          { type: 'delta', content: '半截' },
        ]),
      ),
    )

    const error = await sendAssistantChat({ content: '你好' }, () => {}).catch(
      (reason: unknown) => reason,
    )

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toContain('中断')
  })
})

describe('getLatestAssistantConversation', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('携带 auth_token cookie 请求最近会话并返回载荷', async () => {
    const payload = {
      id: 'c1',
      messages: [
        { id: 'm1', role: 'user', content: '你好', createdAt: '2026-12-18T00:00:00.000Z' },
      ],
    }
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ code: 0, message: 'ok', data: payload }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const conversation = await getLatestAssistantConversation('access-abc')

    expect(conversation).toEqual(payload)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('http://localhost:8081/api/assistant/conversations/latest')
    expect(new Headers(init.headers).get('cookie')).toBe('auth_token=access-abc')
    expect(init.cache).toBe('no-store')
  })

  it('无历史会话时返回 null', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ code: 0, message: 'ok', data: null }), { status: 200 }),
      ),
    )

    await expect(getLatestAssistantConversation('access-abc')).resolves.toBeNull()
  })

  it('后端返回错误信封时抛出 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ code: 40100, message: '请先登录', data: null }), {
            status: 401,
          }),
      ),
    )

    const error = await getLatestAssistantConversation('expired').catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe(40100)
    expect((error as ApiError).message).toBe('请先登录')
  })
})
