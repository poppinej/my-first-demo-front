import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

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

const USER = {
  id: 'user-1',
  email: 'traveler@example.com',
  nickname: null,
  status: 'active',
  createdAt: '2026-12-01T00:00:00.000Z',
}

function meResponse(status: number, data: unknown = null): Response {
  return new Response(
    JSON.stringify({ code: status === 200 ? 0 : status * 100, message: '判定结果', data }),
    { status },
  )
}

/** 断言页面抛出 NEXT_REDIRECT 且目标唯一：防止先渲染内容再重定向。 */
async function expectLoginRedirect(): Promise<void> {
  await expect(AssistantPage()).rejects.toThrow(`NEXT_REDIRECT:${LOGIN_REDIRECT}`)
  expect(redirectState.urls).toEqual([LOGIN_REDIRECT])
}

describe('AssistantPage 服务端门禁', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    cookieState.token = undefined
    redirectState.urls = []
  })

  it('无 auth_token 时不请求 /me，直接重定向登录页', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    await expectLoginRedirect()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it.each([401, 403, 423, 502])('/me 返回 %i 时重定向登录页', async (status) => {
    cookieState.token = 'access-abc'

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meResponse(status))

    await expectLoginRedirect()
  })

  it('凭证有效时渲染对话界面，不发生重定向', async () => {
    cookieState.token = 'access-abc'

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meResponse(200, USER))

    render(await AssistantPage())

    expect(redirectState.urls).toEqual([])
    expect(screen.getByRole('heading', { level: 1, name: 'AI 助手' })).toBeInTheDocument()
    expect(screen.getByRole('log', { name: '对话消息' })).toBeInTheDocument()
    expect(screen.getByLabelText('输入消息')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发送' })).toBeInTheDocument()

    // 视口高度由页面 wrapper 持有：账户区与对话区合计恰好一屏，不出现纵向溢出。
    const wrapper = screen.getByRole('navigation', { name: '账户' }).parentElement as HTMLElement
    expect(wrapper.className).toContain('h-dvh')
    expect(wrapper.className).toContain('flex-col')
  })

  it('已登录时账户区显示邮箱本地部分与退出按钮', async () => {
    cookieState.token = 'access-abc'

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(meResponse(200, USER))

    render(await AssistantPage())

    expect(screen.getByText('traveler')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '退出' })).toBeInTheDocument()
  })
})
