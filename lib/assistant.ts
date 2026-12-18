import { ApiError, request, type AssistantConversation, type AssistantStreamEvent } from '@/lib/api'

/** 流在收到 `done` 或 `error` 之前结束时对外的可读提示。 */
export const STREAM_INTERRUPTED_MESSAGE = '对话意外中断，请稍后再试'

const CHAT_ENDPOINT = '/api/assistant/chat'
const GENERIC_REQUEST_ERROR = '请求失败，请稍后再试'
const INVALID_CONTENT_TYPE_MESSAGE = '响应格式不正确，请稍后再试'
const NETWORK_ERROR_MESSAGE = '网络异常，请检查连接后重试'

export type AssistantStreamEventHandler = (event: AssistantStreamEvent) => void

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** 校验并收窄单条 SSE JSON 载荷；未知类型或必需字段缺失返回 null（调用方忽略该块）。 */
function toAssistantStreamEvent(value: unknown): AssistantStreamEvent | null {
  if (!isRecord(value)) {
    return null
  }

  switch (value.type) {
    case 'meta':
      return typeof value.conversationId === 'string'
        ? { type: 'meta', conversationId: value.conversationId }
        : null
    case 'delta':
      return typeof value.content === 'string' ? { type: 'delta', content: value.content } : null
    case 'done':
      return typeof value.conversationId === 'string' && typeof value.messageId === 'string'
        ? { type: 'done', conversationId: value.conversationId, messageId: value.messageId }
        : null
    case 'error':
      return typeof value.code === 'number' && typeof value.message === 'string'
        ? { type: 'error', code: value.code, message: value.message }
        : null
    default:
      return null
  }
}

function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
}

/** 从事件块中提取 `data:` 行并按 SSE 规则用 `\n` 连接；注释与其他字段被忽略。 */
function extractEventData(block: string): string | null {
  const dataLines: string[] = []

  for (const line of block.split('\n')) {
    if (!line.startsWith('data:')) {
      continue
    }

    const raw = line.slice('data:'.length)

    dataLines.push(raw.startsWith(' ') ? raw.slice(1) : raw)
  }

  return dataLines.length > 0 ? dataLines.join('\n') : null
}

/**
 * 解析助手 SSE 流并逐帧回调。
 *
 * 手写解析（不引入第三方依赖）：`TextDecoder` 流式解码处理多字节跨块，
 * 统一 `\r\n`/`\r` 行尾，空行分块，多行 `data:` 合并，注释与未知类型忽略；
 * 流结束时既未收到 `done` 也未收到 `error` 视为异常中断并抛出 `ApiError`。
 */
export async function parseAssistantStream(
  body: ReadableStream<Uint8Array>,
  onEvent: AssistantStreamEventHandler,
): Promise<void> {
  const reader = body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let terminated = false

  function dispatch(block: string): boolean {
    if (!block.trim()) {
      return false
    }

    const data = extractEventData(block)

    if (!data) {
      return false
    }

    let parsed: unknown

    try {
      parsed = JSON.parse(data)
    } catch {
      return false
    }

    const event = toAssistantStreamEvent(parsed)

    if (!event) {
      return false
    }

    onEvent(event)

    return event.type === 'done' || event.type === 'error'
  }

  try {
    while (!terminated) {
      const { done, value } = await reader.read()

      if (done) {
        break
      }

      buffer = normalizeLineEndings(buffer + decoder.decode(value, { stream: true }))

      let boundary = buffer.indexOf('\n\n')

      while (boundary !== -1) {
        const block = buffer.slice(0, boundary)

        buffer = buffer.slice(boundary + 2)

        if (dispatch(block)) {
          terminated = true
          break
        }

        boundary = buffer.indexOf('\n\n')
      }
    }

    if (!terminated) {
      buffer = normalizeLineEndings(buffer + decoder.decode())

      if (buffer.trim()) {
        terminated = dispatch(buffer)
      }
    }
  } finally {
    if (terminated) {
      try {
        await reader.cancel()
      } catch {
        // 流已关闭时取消失败可以忽略。
      }
    }

    reader.releaseLock()
  }

  if (!terminated) {
    throw new ApiError(STREAM_INTERRUPTED_MESSAGE)
  }
}

interface ErrorEnvelopeLike {
  code?: unknown
  message?: unknown
}

/** 非 2xx 响应归一化为 `ApiError`：优先取统一信封的 `message`，否则用通用文案。 */
async function toRequestError(response: Response): Promise<ApiError> {
  let message = GENERIC_REQUEST_ERROR
  let code: number | undefined = response.status

  try {
    const body: unknown = await response.json()

    if (isRecord(body)) {
      const envelope = body as ErrorEnvelopeLike

      if (typeof envelope.message === 'string' && envelope.message.trim().length > 0) {
        message = envelope.message
      }

      if (typeof envelope.code === 'number') {
        code = envelope.code
      }
    }
  } catch {
    // 非 JSON 错误体按通用文案处理。
  }

  return new ApiError(message, code)
}

export interface SendAssistantChatParams {
  conversationId?: string | null
  content: string
  signal?: AbortSignal
}

/**
 * 向同源 `/api/assistant/chat` 发送消息并解析 SSE 流。
 *
 * 浏览器只请求同源路径；非 2xx 归一化为可读 `ApiError`，2xx 校验
 * `content-type` 为事件流后交给 `parseAssistantStream`。
 */
export async function sendAssistantChat(
  { conversationId, content, signal }: SendAssistantChatParams,
  onEvent: AssistantStreamEventHandler,
): Promise<void> {
  let response: Response

  try {
    response = await fetch(CHAT_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(conversationId ? { conversationId, content } : { content }),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) {
      throw error
    }

    throw new ApiError(NETWORK_ERROR_MESSAGE)
  }

  if (!response.ok) {
    throw await toRequestError(response)
  }

  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes('text/event-stream') || !response.body) {
    throw new ApiError(INVALID_CONTENT_TYPE_MESSAGE, response.status)
  }

  try {
    await parseAssistantStream(response.body, onEvent)
  } catch (error) {
    if (signal?.aborted || error instanceof ApiError) {
      throw error
    }

    throw new ApiError(STREAM_INTERRUPTED_MESSAGE)
  }
}

/**
 * 服务端读取当前用户最近一次会话（含最近 50 条消息）；无会话返回 null。
 *
 * 仅在服务端调用：访问凭证以 `auth_token` cookie 显式转发给后端。
 */
export function getLatestAssistantConversation(
  accessToken: string,
): Promise<AssistantConversation | null> {
  return request<AssistantConversation | null>('/api/assistant/conversations/latest', {
    headers: { cookie: `auth_token=${accessToken}` },
  })
}
