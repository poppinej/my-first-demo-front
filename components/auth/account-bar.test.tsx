import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))

import { AccountBar } from './account-bar'
import { LOGOUT_FAILED_MESSAGE } from './logout-button'

const USER = { id: 'user-1', email: 'traveler@example.com', nickname: null }
const NAMED_USER = { ...USER, nickname: '山野旅人' }

describe('AccountBar', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('未登录渲染指向 /login?next=%2F 的登录链接', () => {
    render(<AccountBar user={null} nextPath="/" />)

    expect(screen.getByRole('link', { name: '登录' })).toHaveAttribute('href', '/login?next=%2F')
    expect(screen.queryByRole('button', { name: '退出' })).not.toBeInTheDocument()
  })

  it('受保护页的登录链接携带编码后的路径', () => {
    render(<AccountBar user={null} nextPath="/assistant" />)

    expect(screen.getByRole('link', { name: '登录' })).toHaveAttribute(
      'href',
      '/login?next=%2Fassistant',
    )
  })

  it('无昵称时渲染邮箱本地部分与退出按钮', () => {
    render(<AccountBar user={USER} nextPath="/" />)

    expect(screen.getByText('traveler')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '退出' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '登录' })).not.toBeInTheDocument()
  })

  it('有昵称时渲染昵称而不是邮箱本地部分', () => {
    render(<AccountBar user={NAMED_USER} nextPath="/" />)

    expect(screen.getByText('山野旅人')).toBeInTheDocument()
    expect(screen.queryByText('traveler')).not.toBeInTheDocument()
  })

  it('昵称只有空白时回退邮箱本地部分', () => {
    render(<AccountBar user={{ ...USER, nickname: '   ' }} nextPath="/" />)

    expect(screen.getByText('traveler')).toBeInTheDocument()
  })

  it('已登录时渲染指向 /me 的个人资料入口', () => {
    render(<AccountBar user={NAMED_USER} nextPath="/" />)

    expect(screen.getByRole('link', { name: '个人资料' })).toHaveAttribute('href', '/me')
  })

  it('未登录时不渲染个人资料入口', () => {
    render(<AccountBar user={null} nextPath="/" />)

    expect(screen.queryByRole('link', { name: '个人资料' })).not.toBeInTheDocument()
  })

  it('已登录的可见文本不含完整邮箱、@ 形式地址与 token', () => {
    const { container } = render(<AccountBar user={USER} nextPath="/" />)

    const text = container.textContent ?? ''

    expect(text).not.toContain('@')
    expect(text).not.toContain(USER.email)
    expect(text.toLowerCase()).not.toContain('token')
  })

  it('已登录且开启攻略入口时渲染指向 /posts 的链接', () => {
    render(<AccountBar user={USER} nextPath="/" showPostsLink />)

    expect(screen.getByRole('link', { name: '攻略' })).toHaveAttribute('href', '/posts')
  })

  it('已登录但未开启攻略入口时不渲染该链接', () => {
    render(<AccountBar user={USER} nextPath="/" />)

    expect(screen.queryByRole('link', { name: '攻略' })).not.toBeInTheDocument()
  })

  it('未登录时不渲染攻略入口', () => {
    render(<AccountBar user={null} nextPath="/" showPostsLink />)

    expect(screen.queryByRole('link', { name: '攻略' })).not.toBeInTheDocument()
  })

  it('登出 401 不触发续期，保持登录态并显示固定失败提示', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"code":40100}', { status: 401 }))

    render(<AccountBar user={USER} nextPath="/" />)

    fireEvent.click(screen.getByRole('button', { name: '退出' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(LOGOUT_FAILED_MESSAGE)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(String(fetchSpy.mock.calls[0][0])).toBe('/api/auth/logout')
    expect(screen.getByText('traveler')).toBeInTheDocument()
  })
})
