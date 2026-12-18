import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const cookieState = vi.hoisted(() => ({ token: undefined as string | undefined }))
const redirectState = vi.hoisted(() => ({ urls: [] as string[] }))

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'auth_token' && cookieState.token ? { name, value: cookieState.token } : undefined,
  }),
}))

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    redirectState.urls.push(url)
    throw new Error(`NEXT_REDIRECT:${url}`)
  },
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))

import AssistantPage from './page'

const LOGIN_REDIRECT = '/login?next=%2Fassistant'
const ME_PATH = '/api/auth/me'
const LATEST_PATH = '/api/assistant/conversations/latest'

const USER = {
  id: 'user-1',
  email: 'traveler@example.com',
  nickname: null,
  status: 'active',
  createdAt: '2026-12-01T00:00:00.000Z',
}

const CONVERSATION = {
  id: 'conv-1',
  messages: [
    {
      id: 'm-1',
      role: 'user',
      content: '帮我安排北京三日游',
      createdAt: '2026-12-18T01:00:00.000Z',
    },
    {
      id: 'm-2',
      role: 'assistant',
      content: '**第一天** 建议先游览故宫。',
      createdAt: '2026-12-18T01:00:05.000Z',
    },
  ],
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function meResponse(status: number, data: unknown = null): Response {
  return jsonResponse(
    { code: status === 200 ? 0 : status * 100, message: '判定结果', data },
    status,
  )
}

function latestResponse(data: unknown): Response {
  return jsonResponse({ code: 0, message: 'ok', data })
}

interface FetchCall {
  url: string
  init?: RequestInit
}

interface BackendStub {
  me?: () => Response
  latest?: () => Response
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input
  }

  return input instanceof URL ? input.toString() : input.url
}

/** 按 URL 分流 mock 后端：未声明的端点一律视为意外调用。 */
function stubBackend(handlers: BackendStub): FetchCall[] {
  const calls: FetchCall[] = []

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = requestUrl(input)
    calls.push({ url, init })

    if (url.endsWith(ME_PATH)) {
      return (handlers.me ?? (() => meResponse(200, USER)))()
    }

    if (url.endsWith(LATEST_PATH)) {
      if (!handlers.latest) {
        throw new Error(`未预期的最近会话请求：${url}`)
      }

      return handlers.latest()
    }

    throw new Error(`未预期的请求：${url}`)
  })

  return calls
}

function latestCalls(calls: FetchCall[]): FetchCall[] {
  return calls.filter((call) => call.url.endsWith(LATEST_PATH))
}

function headerValue(init: RequestInit | undefined, name: string): string | null {
  return new Headers(init?.headers).get(name)
}

/** 断言页面抛出 NEXT_REDIRECT 且目标唯一：防止先渲染内容再重定向。 */
async function expectLoginRedirect(): Promise<void> {
  await expect(AssistantPage()).rejects.toThrow(`NEXT_REDIRECT:${LOGIN_REDIRECT}`)
  expect(redirectState.urls).toEqual([LOGIN_REDIRECT])
}

describe('AssistantPage 服务端取数与门禁', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    cookieState.token = undefined
    redirectState.urls = []
  })

  it('无 auth_token 时不请求后端也不读取最近会话，直接重定向登录页', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    await expectLoginRedirect()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it.each([401, 403, 423, 502])('/me 返回 %i 时重定向登录页且不请求最近会话', async (status) => {
    cookieState.token = 'access-abc'
    const calls = stubBackend({ me: () => meResponse(status) })

    await expectLoginRedirect()
    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toContain(ME_PATH)
    expect(latestCalls(calls)).toHaveLength(0)
  })

  it('已登录时转发 auth_token 读取最近会话并渲染历史消息', async () => {
    cookieState.token = 'access-abc'
    const calls = stubBackend({ latest: () => latestResponse(CONVERSATION) })

    render(await AssistantPage())

    expect(redirectState.urls).toEqual([])
    expect(calls).toHaveLength(2)
    expect(calls[0]?.url).toContain(ME_PATH)
    expect(calls[1]?.url).toContain(LATEST_PATH)
    expect(headerValue(calls[0]?.init, 'cookie')).toBe('auth_token=access-abc')
    expect(headerValue(calls[1]?.init, 'cookie')).toBe('auth_token=access-abc')
    expect(calls[1]?.init?.cache).toBe('no-store')

    expect(screen.getByText('帮我安排北京三日游')).toBeInTheDocument()
    expect(screen.getByText('第一天').tagName).toBe('STRONG')
    expect(screen.getByText(/建议先游览故宫/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByText(/还没有对话/)).not.toBeInTheDocument()
  })

  it('最近会话为 data:null 时渲染空态且没有失败提示', async () => {
    cookieState.token = 'access-abc'
    stubBackend({ latest: () => latestResponse(null) })

    render(await AssistantPage())

    expect(redirectState.urls).toEqual([])
    expect(screen.getByRole('log', { name: '对话消息' })).toBeInTheDocument()
    expect(screen.getByText('还没有对话，告诉我你想去哪里旅行吧')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('最近会话接口返回 500 时不重定向，提示历史加载失败且仍可发送', async () => {
    cookieState.token = 'access-abc'
    stubBackend({
      latest: () => jsonResponse({ code: 50000, message: '服务异常', data: null }, 500),
    })

    render(await AssistantPage())

    expect(redirectState.urls).toEqual([])
    expect(screen.getByRole('alert')).toHaveTextContent('历史对话加载失败')
    expect(screen.getByLabelText('输入消息')).toBeEnabled()
    expect(screen.getByRole('button', { name: '发送' })).toBeEnabled()
  })

  it('最近会话接口网络异常时同样降级，不重定向并提示历史加载失败', async () => {
    cookieState.token = 'access-abc'
    stubBackend({
      latest: () => {
        throw new TypeError('fetch failed')
      },
    })

    render(await AssistantPage())

    expect(redirectState.urls).toEqual([])
    expect(screen.getByRole('alert')).toHaveTextContent('历史对话加载失败')
    expect(screen.getByLabelText('输入消息')).toBeEnabled()
  })

  it('凭证有效时保留账户区与整屏布局，不重定向', async () => {
    cookieState.token = 'access-abc'
    stubBackend({ latest: () => latestResponse(null) })

    render(await AssistantPage())

    expect(redirectState.urls).toEqual([])
    expect(screen.getByRole('heading', { level: 1, name: 'AI 助手' })).toBeInTheDocument()
    expect(screen.getByRole('log', { name: '对话消息' })).toBeInTheDocument()
    expect(screen.getByLabelText('输入消息')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发送' })).toBeInTheDocument()
    expect(screen.queryByText(/零网络请求/)).not.toBeInTheDocument()

    // 视口高度由页面 wrapper 持有：账户区与对话区合计恰好一屏，不出现纵向溢出。
    const wrapper = screen.getByRole('navigation', { name: '账户' }).parentElement as HTMLElement
    expect(wrapper.className).toContain('h-dvh')
    expect(wrapper.className).toContain('flex-col')

    expect(screen.getByText('traveler')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '退出' })).toBeInTheDocument()
  })
})
