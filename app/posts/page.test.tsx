import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getPostList } = vi.hoisted(() => ({ getPostList: vi.fn() }))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()

  return { ...actual, getPostList }
})

// 重试入口是 Server Action，测试里不进入 next/cache。
vi.mock('./actions', () => ({ retryPosts: vi.fn(async () => {}) }))

// 列表容器用路由跳转切换排序；单元测试里没有 App Router 上下文。
vi.mock('next/navigation', () => {
  const searchParams = new URLSearchParams()

  return { useRouter: () => ({ push: vi.fn() }), useSearchParams: () => searchParams }
})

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
      authorName: '用户000007',
      authorAvatar: '',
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
    // 容器挂载时会把滚动位置拉回顶部；jsdom 没有实现 scrollTo。
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  it('缺省按最新排序取数，不再传页码', async () => {
    render(await PostsPage({ searchParams: Promise.resolve({}) }))

    expect(getPostList).toHaveBeenCalledWith({ sort: 'latest', tag: undefined })
    expect(screen.getByRole('link', { name: '北京三日' })).toBeInTheDocument()
  })

  it('非法排序按最新处理', async () => {
    render(await PostsPage({ searchParams: Promise.resolve({ sort: 'hot', page: '3' }) }))

    expect(getPostList).toHaveBeenCalledWith({ sort: 'latest', tag: undefined })
  })

  it('合法排序与标签原样透传给后端', async () => {
    render(
      await PostsPage({ searchParams: Promise.resolve({ sort: 'comments', tag: 'city-walk' }) }),
    )

    expect(getPostList).toHaveBeenCalledWith({ sort: 'comments', tag: 'city-walk' })
  })

  it('旧地址里的 page 参数不再影响取数（页内追加接管翻页）', async () => {
    render(await PostsPage({ searchParams: Promise.resolve({ page: '2' }) }))

    expect(getPostList).toHaveBeenCalledWith({ sort: 'latest', tag: undefined })
  })

  it('非 kebab-case 的标签按未筛选处理，排序仍保留', async () => {
    render(await PostsPage({ searchParams: Promise.resolve({ tag: 'Food', sort: 'upvotes' }) }))

    expect(getPostList).toHaveBeenCalledWith({ sort: 'upvotes', tag: undefined })
  })

  it('后端不可达时渲染错误态与重试入口，而不是空态', async () => {
    getPostList.mockRejectedValue(new Error('无法连接到后端服务'))

    render(await PostsPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole('alert')).toHaveTextContent('无法连接到后端服务')
    expect(screen.getByRole('button', { name: '重试' })).toBeEnabled()
    expect(screen.queryByText('还没有攻略')).toBeNull()
  })
})
