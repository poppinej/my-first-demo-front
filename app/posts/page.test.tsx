import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getPostList } = vi.hoisted(() => ({ getPostList: vi.fn() }))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()

  return { ...actual, getPostList }
})

// 重试入口是 Server Action，测试里不进入 next/cache。
vi.mock('./actions', () => ({ retryPosts: vi.fn(async () => {}) }))

import type { PostPage } from '@/lib/api'

import PostsPage from './page'

const PAGE: PostPage = {
  items: [
    {
      id: '42',
      title: '北京三日',
      coverImage: '',
      publishedAt: '2026-12-01T08:00:00Z',
      tags: ['food'],
      authorId: '7',
      commentCount: 2,
      upCount: 5,
      collectCount: 1,
    },
  ],
  page: 1,
  size: 12,
  total: 1,
  nextCursor: null,
  hasMore: false,
}

describe('PostsPage', () => {
  beforeEach(() => {
    getPostList.mockReset()
    getPostList.mockResolvedValue(PAGE)
  })

  it('非法页码按第 1 页取数', async () => {
    render(await PostsPage({ searchParams: Promise.resolve({ page: 'abc' }) }))

    expect(getPostList).toHaveBeenCalledWith({ page: 1, tag: undefined })
    expect(screen.getByRole('link', { name: '北京三日' })).toBeInTheDocument()
  })

  it('页码小于 1 也按第 1 页取数', async () => {
    render(await PostsPage({ searchParams: Promise.resolve({ page: '0' }) }))

    expect(getPostList).toHaveBeenCalledWith({ page: 1, tag: undefined })
  })

  it('合法页码与标签原样透传给后端', async () => {
    render(await PostsPage({ searchParams: Promise.resolve({ page: '2', tag: 'city-walk' }) }))

    expect(getPostList).toHaveBeenCalledWith({ page: 2, tag: 'city-walk' })
  })

  it('非 kebab-case 的标签按未筛选处理', async () => {
    render(await PostsPage({ searchParams: Promise.resolve({ tag: 'Food' }) }))

    expect(getPostList).toHaveBeenCalledWith({ page: 1, tag: undefined })
  })

  it('后端不可达时渲染错误态与重试入口，而不是空态', async () => {
    getPostList.mockRejectedValue(new Error('无法连接到后端服务'))

    render(await PostsPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole('alert')).toHaveTextContent('无法连接到后端服务')
    expect(screen.getByRole('button', { name: '重试' })).toBeEnabled()
    expect(screen.queryByText('还没有攻略')).toBeNull()
  })
})
