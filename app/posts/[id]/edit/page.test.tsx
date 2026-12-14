import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getPostDetail: vi.fn(),
  getCurrentUser: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
  token: { value: 'token-abc' as string | undefined },
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()

  return { ...actual, getPostDetail: mocks.getPostDetail }
})

vi.mock('@/lib/session', () => ({ getCurrentUser: mocks.getCurrentUser }))

vi.mock('next/navigation', () => ({
  notFound: mocks.notFound,
  redirect: mocks.redirect,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      mocks.token.value && name === 'auth_token' ? { value: mocks.token.value } : undefined,
  }),
}))

// 编辑页只关心门禁与装配，表单行为由组 7 / 8.3 的组件测试覆盖。
vi.mock('@/components/posts/post-form', () => ({
  default: (props: { postId?: string; initial?: { title?: string } }) => (
    <form
      data-testid="post-form-stub"
      data-post-id={props.postId}
      data-title={props.initial?.title}
    />
  ),
}))

// 重试入口是 Server Action，测试里不进入 next/cache。
vi.mock('./actions', () => ({ retryEditPost: vi.fn(async () => {}) }))

import { ApiError, type PostDetail } from '@/lib/api'

import EditPostPage from './page'

const POST: PostDetail = {
  id: '42',
  title: '北京三日',
  content: '第一天去了故宫。',
  coverImage: '',
  tags: ['city-walk'],
  status: 'published',
  authorId: '7',
  authorName: '山野旅人',
  authorAvatar: '',
  createdAt: '2026-12-01T07:00:00Z',
  updatedAt: '2026-12-01T07:30:00Z',
  publishedAt: '2026-12-01T08:00:00Z',
}

function props(id: string) {
  return { params: Promise.resolve({ id }) }
}

describe('EditPostPage', () => {
  beforeEach(() => {
    mocks.getPostDetail.mockReset()
    mocks.getCurrentUser.mockReset()
    mocks.notFound.mockClear()
    mocks.redirect.mockClear()
    mocks.token.value = 'token-abc'
    mocks.getPostDetail.mockResolvedValue(POST)
    mocks.getCurrentUser.mockResolvedValue({ id: '7', email: 'author@example.com' })
  })

  it('未登录时重定向登录页并携带回到编辑页的地址，不请求后端', async () => {
    mocks.getCurrentUser.mockResolvedValue(null)

    await expect(EditPostPage(props('42'))).rejects.toThrow(
      'NEXT_REDIRECT:/login?next=%2Fposts%2F42%2Fedit',
    )

    expect(mocks.getPostDetail).not.toHaveBeenCalled()
  })

  it('非作者访问他人已发布帖时呈现无权提示与回详情入口', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: '8', email: 'other@example.com' })

    render(await EditPostPage(props('42')))

    expect(screen.getByText('只有作者可以编辑这篇攻略')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '回到帖子详情' })).toHaveAttribute('href', '/posts/42')
    expect(screen.queryByTestId('post-form-stub')).toBeNull()
  })

  it('他人草稿与不存在的标识同形，走 notFound', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: '8', email: 'other@example.com' })
    mocks.getPostDetail.mockRejectedValue(new ApiError('帖子不存在', 40400))

    await expect(EditPostPage(props('42'))).rejects.toThrow('NEXT_NOT_FOUND')
  })

  it('后端返回了他人草稿时同样按不存在处理', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: '8', email: 'other@example.com' })
    mocks.getPostDetail.mockResolvedValue({ ...POST, status: 'draft', publishedAt: '' })

    await expect(EditPostPage(props('42'))).rejects.toThrow('NEXT_NOT_FOUND')
  })

  it('作者打开时把现有内容交给表单预填', async () => {
    render(await EditPostPage(props('42')))

    const form = screen.getByTestId('post-form-stub')

    expect(form).toHaveAttribute('data-post-id', '42')
    expect(form).toHaveAttribute('data-title', '北京三日')
    expect(mocks.getPostDetail).toHaveBeenCalledWith('42', 'token-abc')
  })

  it('后端不可达时渲染错误态与重试入口，而不是无权提示', async () => {
    mocks.getPostDetail.mockRejectedValue(new ApiError('无法连接到后端服务'))

    render(await EditPostPage(props('42')))

    expect(screen.getByRole('alert')).toHaveTextContent('无法连接到后端服务')
    expect(screen.getByRole('button', { name: '重试' })).toBeEnabled()
    expect(screen.queryByText('只有作者可以编辑这篇攻略')).toBeNull()
  })
})
