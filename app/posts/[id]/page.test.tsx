import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getPostDetail: vi.fn(),
  getCurrentUser: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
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
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      mocks.token.value && name === 'auth_token' ? { value: mocks.token.value } : undefined,
  }),
}))

// 重试入口是 Server Action，测试里不进入 next/cache。
vi.mock('./actions', () => ({ retryPostDetail: vi.fn(async () => {}) }))

import { ApiError, type PostDetail } from '@/lib/api'

import PostDetailPage from './page'

const POST: PostDetail = {
  id: '42',
  title: '北京三日',
  content: '第一天去了故宫。',
  coverImage: '',
  tags: ['city-walk'],
  status: 'published',
  authorId: '7',
  createdAt: '2026-12-01T07:00:00Z',
  updatedAt: '2026-12-01T07:30:00Z',
  publishedAt: '2026-12-01T08:00:00Z',
}

function params(id: string) {
  return { params: Promise.resolve({ id }) }
}

describe('PostDetailPage', () => {
  beforeEach(() => {
    mocks.getPostDetail.mockReset()
    mocks.getCurrentUser.mockReset()
    mocks.notFound.mockClear()
    mocks.token.value = 'token-abc'
    mocks.getPostDetail.mockResolvedValue(POST)
    mocks.getCurrentUser.mockResolvedValue({ id: '7', email: 'author@example.com' })
  })

  it('非十进制标识直接走 notFound，不请求后端', async () => {
    await expect(PostDetailPage(params('abc'))).rejects.toThrow('NEXT_NOT_FOUND')

    expect(mocks.notFound).toHaveBeenCalledTimes(1)
    expect(mocks.getPostDetail).not.toHaveBeenCalled()
  })

  it('后端返回 40400 时与不存在的标识同形呈现', async () => {
    mocks.getPostDetail.mockRejectedValue(new ApiError('帖子不存在', 40400))

    await expect(PostDetailPage(params('99'))).rejects.toThrow('NEXT_NOT_FOUND')

    expect(mocks.notFound).toHaveBeenCalledTimes(1)
  })

  it('后端不可达时渲染错误态与重试入口，而不是「不存在」', async () => {
    mocks.getPostDetail.mockRejectedValue(new ApiError('无法连接到后端服务'))

    render(await PostDetailPage(params('42')))

    expect(screen.getByRole('alert')).toHaveTextContent('无法连接到后端服务')
    expect(screen.getByRole('button', { name: '重试' })).toBeEnabled()
    expect(screen.queryByText('帖子不存在或已删除')).toBeNull()
  })

  it('有凭证时把访问凭证转发给后端，作者因此可见自己的草稿', async () => {
    mocks.getPostDetail.mockResolvedValue({ ...POST, status: 'draft', publishedAt: '' })

    render(await PostDetailPage(params('42')))

    expect(mocks.getPostDetail).toHaveBeenCalledWith('42', 'token-abc')
    expect(screen.getByText('草稿')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '编辑' })).toHaveAttribute('href', '/posts/42/edit')
  })

  it('匿名访问不携带凭证，也不出现作者操作区', async () => {
    mocks.token.value = undefined
    mocks.getCurrentUser.mockResolvedValue(null)

    render(await PostDetailPage(params('42')))

    expect(mocks.getPostDetail).toHaveBeenCalledWith('42', undefined)
    expect(screen.queryByRole('link', { name: '编辑' })).toBeNull()
    expect(screen.queryByRole('button', { name: '删除' })).toBeNull()
  })

  it('非作者不出现作者操作区', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: '8', email: 'other@example.com' })

    render(await PostDetailPage(params('42')))

    expect(screen.queryByRole('link', { name: '编辑' })).toBeNull()
  })
})
