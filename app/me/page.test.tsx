import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getProfileView: vi.fn(),
  getCurrentUser: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
}))

vi.mock('@/lib/profile', () => ({ getProfileView: mocks.getProfileView }))

vi.mock('@/lib/session', () => ({ getCurrentUser: mocks.getCurrentUser }))

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: string }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock('@/components/auth/account-bar', () => ({
  AccountBar: (props: { nextPath: string }) => (
    <nav data-testid="account-bar-stub" data-next-path={props.nextPath} />
  ),
}))

// 页面只关心门禁与装配，表单行为由 profile-form 的组件测试覆盖。
vi.mock('@/components/user/profile-form', () => ({
  ProfileForm: (props: { initial: unknown; fallbackName: string }) => (
    <form
      data-testid="profile-form-stub"
      data-fallback={props.fallbackName}
      data-initial={JSON.stringify(props.initial)}
    />
  ),
}))

// 重试入口是 Server Action，测试里不进入 next/cache。
vi.mock('./actions', () => ({ retryMeProfile: vi.fn(async () => {}) }))

import MePage from './page'

const PROFILE = {
  id: 'user-012345',
  email: 'traveler@example.com',
  nickname: '山野旅人',
  avatarUrl: 'https://cdn.example.com/a.png',
  bio: '走走停停',
  interests: ['food'],
  createdAt: '2026-12-01T00:00:00.000Z',
}

describe('MePage', () => {
  beforeEach(() => {
    mocks.getProfileView.mockReset()
    mocks.getCurrentUser.mockReset()
    mocks.redirect.mockClear()
    mocks.getCurrentUser.mockResolvedValue({
      id: 'user-012345',
      email: 'traveler@example.com',
      nickname: '山野旅人',
    })
  })

  it('未登录（取数层把 401/403/423 折叠为 unauthorized）时重定向登录页且不渲染表单', async () => {
    mocks.getProfileView.mockResolvedValue({ state: 'unauthorized' })

    await expect(MePage()).rejects.toThrow('NEXT_REDIRECT:/login?next=%2Fme')
    expect(mocks.redirect).toHaveBeenCalledWith('/login?next=%2Fme')
  })

  it('后端不可达时渲染错误态与重试入口，不渲染表单', async () => {
    mocks.getProfileView.mockResolvedValue({
      state: 'unavailable',
      message: '无法连接到后端服务',
    })

    render(await MePage())

    expect(screen.getByRole('alert')).toHaveTextContent('个人资料暂时打不开')
    expect(screen.getByRole('alert')).toHaveTextContent('无法连接到后端服务')
    expect(screen.getByRole('button', { name: '重试' })).toBeEnabled()
    expect(screen.queryByTestId('profile-form-stub')).toBeNull()
  })

  it('已登录时渲染账户区、页头与带回填初值的表单', async () => {
    mocks.getProfileView.mockResolvedValue({ state: 'ready', profile: PROFILE })

    render(await MePage())

    expect(screen.getByTestId('account-bar-stub')).toHaveAttribute('data-next-path', '/me')
    expect(screen.getByRole('heading', { name: '个人资料' })).toBeInTheDocument()
    expect(screen.getByText('编辑你的个人资料与兴趣标签。')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← 返回首页' })).toHaveAttribute('href', '/')

    const form = screen.getByTestId('profile-form-stub')

    expect(form).toHaveAttribute('data-fallback', '用户012345')
    expect(JSON.parse(form.getAttribute('data-initial') ?? '{}')).toEqual({
      nickname: '山野旅人',
      avatarUrl: 'https://cdn.example.com/a.png',
      bio: '走走停停',
      interests: ['food'],
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
