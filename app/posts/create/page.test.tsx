import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  user: null as { id: string; email: string } | null,
  redirects: [] as string[],
}))

vi.mock('@/lib/session', () => ({ getCurrentUser: async () => state.user }))

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    state.redirects.push(url)
    throw new Error(`NEXT_REDIRECT:${url}`)
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

// 表单本身由组 7 的组件测试覆盖，页面测试只关心门禁与装配。
vi.mock('@/components/posts/post-form', () => ({
  default: () => <form data-testid="post-form-stub" />,
}))

import CreatePostPage from './page'

const LOGIN_REDIRECT = '/login?next=%2Fposts%2Fcreate'

describe('CreatePostPage 登录门禁', () => {
  afterEach(() => {
    state.user = null
    state.redirects = []
  })

  it('未登录时重定向登录页并携带回跳地址', async () => {
    await expect(CreatePostPage()).rejects.toThrow(`NEXT_REDIRECT:${LOGIN_REDIRECT}`)

    expect(state.redirects).toEqual([LOGIN_REDIRECT])
  })

  it('已登录时直接渲染发布表单，不发生重定向', async () => {
    state.user = { id: '7', email: 'author@example.com' }

    render(await CreatePostPage())

    expect(state.redirects).toEqual([])
    expect(screen.getByTestId('post-form-stub')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: '写攻略' })).toBeInTheDocument()
  })
})
