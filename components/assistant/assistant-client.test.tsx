import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AssistantConversation } from '@/lib/api'

import { AssistantClient, MAX_INPUT_HEIGHT, MAX_INPUT_LENGTH } from './assistant-client'

const scrollIntoViewMock = vi.fn()
const fetchMock = vi.fn()
const encoder = new TextEncoder()

interface ControlledStream {
  response: Response
  send: (event: unknown) => void
}

/** 可逐帧推送、保持打开的 SSE 响应，用于观察生成中状态。 */
function controlledSseResponse(): ControlledStream {
  let controller: ReadableStreamDefaultController<Uint8Array> | null = null
  const body = new ReadableStream<Uint8Array>({
    start(current) {
      controller = current
    },
  })
  const response = new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/event-stream; charset=utf-8' },
  })

  return {
    response,
    send(event) {
      controller?.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
    },
  }
}

/** 一次性写入全部事件并关闭的 SSE 响应。 */
function sseResponse(events: unknown[]): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const event of events) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
      }
      controller.close()
    },
  })

  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/event-stream; charset=utf-8' },
  })
}

function renderClient(
  props: {
    initialConversation?: AssistantConversation | null
    historyLoadFailed?: boolean
  } = {},
) {
  return render(
    <AssistantClient
      initialConversation={props.initialConversation ?? null}
      historyLoadFailed={props.historyLoadFailed}
    />,
  )
}

function typeAndSend(text: string) {
  fireEvent.change(screen.getByLabelText('输入消息'), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: '发送' }))
}

function requestBody(callIndex: number): Record<string, unknown> {
  const [, init] = fetchMock.mock.calls[callIndex] as [string, RequestInit]

  return JSON.parse(String(init.body)) as Record<string, unknown>
}

describe('AssistantClient', () => {
  beforeEach(() => {
    scrollIntoViewMock.mockClear()
    fetchMock.mockReset()
    Element.prototype.scrollIntoView = scrollIntoViewMock
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('无历史会话时渲染标题、消息列表、空态与底部输入区', () => {
    renderClient()

    expect(screen.getByRole('heading', { level: 1, name: 'AI 助手' })).toBeInTheDocument()
    const log = screen.getByRole('log', { name: '对话消息' })
    expect(log).toHaveAttribute('aria-live', 'polite')
    expect(within(log).getByText('还没有对话，告诉我你想去哪里旅行吧')).toBeInTheDocument()
    expect(screen.getByLabelText('输入消息')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发送' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '新对话' })).toBeInTheDocument()
  })

  it('渲染历史消息：用户消息保留换行纯文本，助手消息按 Markdown 渲染并转义原始 HTML', () => {
    const history: AssistantConversation = {
      id: 'conv-1',
      messages: [
        {
          id: 'm1',
          role: 'user',
          content: '第一行\n**第二行原样**',
          createdAt: '2026-12-18T00:00:00.000Z',
        },
        {
          id: 'm2',
          role: 'assistant',
          content: '**加粗回复** 与 <script>alert(1)</script>',
          createdAt: '2026-12-18T00:00:01.000Z',
        },
      ],
    }

    renderClient({ initialConversation: history })

    const log = screen.getByRole('log', { name: '对话消息' })
    const bubbles = Array.from(log.querySelectorAll<HTMLElement>(':scope > div'))

    expect(bubbles).toHaveLength(2)
    expect(bubbles[0]).toHaveTextContent('第一行')
    expect(bubbles[0].textContent).toBe('第一行\n**第二行原样**')
    expect(bubbles[0].querySelector('strong')).toBeNull()
    expect(within(bubbles[0]).getByText(/第一行/)).toHaveClass('whitespace-pre-wrap')

    expect(bubbles[1].querySelector('strong')?.textContent).toBe('加粗回复')
    expect(bubbles[1].textContent).toContain('<script>alert(1)</script>')
    expect(log.querySelector('script')).toBeNull()
    expect(within(log).queryByText('还没有对话，告诉我你想去哪里旅行吧')).toBeNull()
  })

  it('发送消息后乐观追加并清空输入，增量渲染，done 后恢复可发送', async () => {
    const stream = controlledSseResponse()
    fetchMock.mockResolvedValue(stream.response)
    renderClient()

    typeAndSend('你好')

    const log = screen.getByRole('log', { name: '对话消息' })

    expect(within(log).getByText('你好')).toBeInTheDocument()
    expect(within(log).getByText('正在生成…')).toBeInTheDocument()
    expect(screen.getByLabelText('输入消息')).toHaveValue('')
    expect(screen.getByRole('button', { name: '发送' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '新对话' })).toBeDisabled()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(scrollIntoViewMock).toHaveBeenCalled()

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/assistant/chat')
    expect(init.method).toBe('POST')
    expect(requestBody(0)).toEqual({ content: '你好' })

    const scrollCallsBeforeDelta = scrollIntoViewMock.mock.calls.length

    await act(async () => {
      stream.send({ type: 'meta', conversationId: 'c1' })
      stream.send({ type: 'delta', content: '第一段' })
    })

    await waitFor(() => {
      expect(within(log).getByText('第一段')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: '发送' })).toBeDisabled()

    await act(async () => {
      stream.send({ type: 'delta', content: '，第二段' })
    })

    await waitFor(() => {
      expect(within(log).getByText('第一段，第二段')).toBeInTheDocument()
    })
    expect(scrollIntoViewMock.mock.calls.length).toBeGreaterThan(scrollCallsBeforeDelta)

    await act(async () => {
      stream.send({ type: 'done', conversationId: 'c1', messageId: 'm1' })
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '发送' })).toBeEnabled()
      expect(screen.getByRole('button', { name: '新对话' })).toBeEnabled()
    })
    expect(within(log).getByText('第一段，第二段')).toBeInTheDocument()
    expect(within(log).queryByText('正在生成…')).toBeNull()
  })

  it('第二次发送携带 meta 事件返回的 conversationId', async () => {
    fetchMock
      .mockResolvedValueOnce(
        sseResponse([
          { type: 'meta', conversationId: 'c1' },
          { type: 'delta', content: '收到' },
          { type: 'done', conversationId: 'c1', messageId: 'm1' },
        ]),
      )
      .mockResolvedValueOnce(
        sseResponse([
          { type: 'meta', conversationId: 'c1' },
          { type: 'delta', content: '继续回复' },
          { type: 'done', conversationId: 'c1', messageId: 'm2' },
        ]),
      )
    renderClient()

    typeAndSend('第一句')

    await waitFor(() => {
      expect(screen.getByText('收到')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '发送' })).toBeEnabled()
    })

    typeAndSend('第二句')

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    expect(requestBody(0)).toEqual({ content: '第一句' })
    expect(requestBody(0)).not.toHaveProperty('conversationId')
    expect(requestBody(1)).toEqual({ conversationId: 'c1', content: '第二句' })

    await waitFor(() => {
      expect(screen.getByText('继续回复')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '发送' })).toBeEnabled()
    })
  })

  it('生成期间发送与新对话按钮禁用，按 Enter 也不会发起新请求', async () => {
    const stream = controlledSseResponse()
    fetchMock.mockResolvedValue(stream.response)
    renderClient()

    typeAndSend('进行中')

    expect(screen.getByRole('button', { name: '发送' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '新对话' })).toBeDisabled()

    const input = screen.getByLabelText('输入消息')
    fireEvent.change(input, { target: { value: '第二条' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.click(screen.getByRole('button', { name: '发送' }))
    fireEvent.click(screen.getByRole('button', { name: '新对话' }))

    expect(fetchMock).toHaveBeenCalledTimes(1)

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(within(log).getByText('进行中')).toBeInTheDocument()
    expect(within(log).queryByText('第二条')).toBeNull()

    await act(async () => {
      stream.send({ type: 'delta', content: '好了' })
      stream.send({ type: 'done', conversationId: 'c1', messageId: 'm1' })
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '发送' })).toBeEnabled()
      expect(within(log).getByText('好了')).toBeInTheDocument()
    })
  })

  it('空白消息不发送，也不追加消息', () => {
    renderClient()

    typeAndSend('   \n  ')

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(within(log).getByText('还没有对话，告诉我你想去哪里旅行吧')).toBeInTheDocument()
    expect(scrollIntoViewMock).not.toHaveBeenCalled()
  })

  it('点击新对话清空消息并解除会话，下一条消息不携带 conversationId', async () => {
    const history: AssistantConversation = {
      id: 'conv-1',
      messages: [
        {
          id: 'm1',
          role: 'user',
          content: '历史提问',
          createdAt: '2026-12-18T00:00:00.000Z',
        },
        {
          id: 'm2',
          role: 'assistant',
          content: '历史回复',
          createdAt: '2026-12-18T00:00:01.000Z',
        },
      ],
    }
    fetchMock
      .mockResolvedValueOnce(
        sseResponse([
          { type: 'meta', conversationId: 'c2' },
          { type: 'delta', content: '续接回复' },
          { type: 'done', conversationId: 'c2', messageId: 'm3' },
        ]),
      )
      .mockResolvedValueOnce(
        sseResponse([
          { type: 'meta', conversationId: 'c3' },
          { type: 'delta', content: '新回复' },
          { type: 'done', conversationId: 'c3', messageId: 'm4' },
        ]),
      )
    renderClient({ initialConversation: history })

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(within(log).getByText('历史提问')).toBeInTheDocument()

    typeAndSend('续接')

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(within(log).getByText('续接回复')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '发送' })).toBeEnabled()
    })
    expect(requestBody(0)).toEqual({ conversationId: 'conv-1', content: '续接' })

    fireEvent.click(screen.getByRole('button', { name: '新对话' }))

    expect(within(log).getByText('还没有对话，告诉我你想去哪里旅行吧')).toBeInTheDocument()
    expect(within(log).queryByText('历史提问')).toBeNull()
    expect(within(log).queryByText('续接')).toBeNull()

    typeAndSend('全新话题')

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(within(log).getByText('新回复')).toBeInTheDocument()
    })
    expect(requestBody(1)).toEqual({ content: '全新话题' })
    expect(requestBody(1)).not.toHaveProperty('conversationId')
  })

  it('非 2xx 响应显示可读错误（role=alert），已追加消息保留且恢复可发送', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ code: 50300, message: 'AI 助手暂时不可用，请稍后再试', data: null }),
        { status: 503, headers: { 'content-type': 'application/json' } },
      ),
    )
    renderClient()

    typeAndSend('会失败')

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('AI 助手暂时不可用，请稍后再试')
    })

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(within(log).getByText('会失败')).toBeInTheDocument()
    expect(within(log).queryByText('正在生成…')).toBeNull()
    expect(log.querySelectorAll(':scope > div')).toHaveLength(1)
    await waitFor(() => expect(screen.getByRole('button', { name: '发送' })).toBeEnabled())

    fireEvent.click(screen.getByRole('button', { name: '新对话' }))

    expect(screen.queryByRole('alert')).toBeNull()
    expect(within(log).getByText('还没有对话，告诉我你想去哪里旅行吧')).toBeInTheDocument()
  })

  it('流内 error 事件显示其 message，并保留已收到的部分文本', async () => {
    fetchMock.mockResolvedValue(
      sseResponse([
        { type: 'meta', conversationId: 'c1' },
        { type: 'delta', content: '部分回复' },
        { type: 'error', code: 50300, message: '模型暂时不可用' },
      ]),
    )
    renderClient()

    typeAndSend('问一下')

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('模型暂时不可用')
    })

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(within(log).getByText('部分回复')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: '发送' })).toBeEnabled())
  })

  it('流在 done/error 之前结束时显示中断错误并恢复可发送', async () => {
    fetchMock.mockResolvedValue(
      sseResponse([
        { type: 'meta', conversationId: 'c1' },
        { type: 'delta', content: '半截内容' },
      ]),
    )
    renderClient()

    typeAndSend('中断测试')

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/中断/)
    })

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(within(log).getByText('半截内容')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: '发送' })).toBeEnabled())
  })

  it('历史加载失败时显示提示，输入区仍可正常发送', async () => {
    fetchMock.mockResolvedValue(
      sseResponse([
        { type: 'meta', conversationId: 'c9' },
        { type: 'delta', content: '新回复' },
        { type: 'done', conversationId: 'c9', messageId: 'm9' },
      ]),
    )
    renderClient({ historyLoadFailed: true })

    expect(screen.getByRole('alert')).toHaveTextContent(/历史对话加载失败/)

    typeAndSend('仍然可以问')

    const log = screen.getByRole('log', { name: '对话消息' })

    await waitFor(() => {
      expect(within(log).getByText('新回复')).toBeInTheDocument()
    })
    expect(within(log).getByText('仍然可以问')).toBeInTheDocument()
  })

  it('输入框限制 500 字符且已输入内容可发送', async () => {
    fetchMock.mockResolvedValue(
      sseResponse([
        { type: 'meta', conversationId: 'c1' },
        { type: 'delta', content: '收到' },
        { type: 'done', conversationId: 'c1', messageId: 'm1' },
      ]),
    )
    renderClient()

    const input = screen.getByLabelText('输入消息')
    expect(input).toHaveAttribute('maxLength', String(MAX_INPUT_LENGTH))

    const longText = 'a'.repeat(MAX_INPUT_LENGTH)
    typeAndSend(longText)

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(requestBody(0)).toEqual({ content: longText })

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(within(log).getByText(longText)).toBeInTheDocument()
    await waitFor(() => expect(within(log).getByText('收到')).toBeInTheDocument())
  })

  it('Enter 发送，Shift+Enter 仅换行，输入法组合期间 Enter 不发送', async () => {
    fetchMock.mockImplementation(async () =>
      sseResponse([
        { type: 'meta', conversationId: 'c1' },
        { type: 'delta', content: '好的' },
        { type: 'done', conversationId: 'c1', messageId: 'm1' },
      ]),
    )
    renderClient()

    const input = screen.getByLabelText('输入消息')

    fireEvent.change(input, { target: { value: '组合中' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(input).toHaveValue('组合中')

    fireEvent.change(input, { target: { value: 'shift 换行' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(input).toHaveValue('shift 换行')

    fireEvent.change(input, { target: { value: 'enter 发送' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(input).toHaveValue('')

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(within(log).getByText('enter 发送')).toBeInTheDocument()
    await waitFor(() => expect(within(log).getByText('好的')).toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('button', { name: '发送' })).toBeEnabled())
  })

  it('输入区为多行控件并随内容自动增高，达到上限后停止增高', () => {
    renderClient()

    const input = screen.getByLabelText('输入消息') as HTMLTextAreaElement
    expect(input.tagName).toBe('TEXTAREA')

    Object.defineProperty(input, 'scrollHeight', { configurable: true, value: 96 })
    fireEvent.change(input, { target: { value: '第一行\n第二行\n第三行' } })
    expect(input.style.height).toBe('96px')

    Object.defineProperty(input, 'scrollHeight', { configurable: true, value: 400 })
    fireEvent.change(input, { target: { value: '一\n二\n三\n四\n五\n六\n七' } })
    expect(input.style.height).toBe(`${MAX_INPUT_HEIGHT}px`)
  })

  it('页头提供返回首页链接，列表区自适应滚动、输入区贴底', () => {
    renderClient()

    expect(screen.getByRole('link', { name: '返回首页' })).toHaveAttribute('href', '/')

    const log = screen.getByRole('log', { name: '对话消息' })
    const listRegion = log.parentElement as HTMLElement
    expect(listRegion.className).toContain('flex-1')
    expect(listRegion.className).toContain('overflow-y-auto')

    const footer = screen.getByRole('button', { name: '发送' }).closest('footer')
    expect(footer).not.toBeNull()

    const root = footer?.parentElement as HTMLElement
    expect(root.className).toContain('flex-col')
    // 视口高度由页面 wrapper 持有（见 app/assistant/page.tsx），组件只占满剩余高度。
    expect(root.className).toContain('flex-1')
    expect(root.className).toContain('min-h-0')
  })

  it('组件卸载时中止进行中的聊天请求', async () => {
    const stream = controlledSseResponse()
    fetchMock.mockResolvedValue(stream.response)
    const { unmount } = renderClient()

    typeAndSend('卸载测试')

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const signal = init.signal as AbortSignal

    expect(signal.aborted).toBe(false)

    unmount()

    expect(signal.aborted).toBe(true)
  })
})
