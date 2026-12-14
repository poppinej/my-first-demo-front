import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchPostPage, push, searchParams } = vi.hoisted(() => ({
  fetchPostPage: vi.fn(),
  push: vi.fn(),
  searchParams: new URLSearchParams(),
}))

vi.mock('@/lib/posts-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/posts-client')>()),
  fetchPostPage,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => searchParams,
}))

import type { PostListItem, PostPage } from '@/lib/api'

import PostFeed from './post-feed'

function makeItem(id: number): PostListItem {
  return {
    id: String(id),
    title: `帖子 ${id}`,
    coverImage: '',
    publishedAt: '2026-12-01T08:00:00Z',
    tags: [],
    authorId: '7',
    authorName: '用户000007',
    authorAvatar: '',
    commentCount: 0,
    upCount: 0,
    collectCount: 0,
  }
}

function makeItems(count: number): PostListItem[] {
  return Array.from({ length: count }, (_, index) => makeItem(index + 1))
}

function makePage(overrides: Partial<PostPage> = {}): PostPage {
  return { items: [], page: 1, size: 12, total: 0, nextCursor: null, hasMore: false, ...overrides }
}

function envelope(data: unknown): Response {
  return new Response(JSON.stringify({ code: 0, message: 'ok', data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

describe('PostFeed', () => {
  beforeEach(() => {
    fetchPostPage.mockReset()
    push.mockReset()
    // 容器挂载时会把滚动位置拉回顶部；jsdom 没有实现 scrollTo。
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  it('首屏直接渲染 initialPage 的全部条目', () => {
    render(<PostFeed initialPage={makePage({ items: makeItems(12), total: 12 })} sort="latest" />)

    expect(screen.getAllByRole('link', { name: /^帖子 \d+$/ })).toHaveLength(12)
  })

  it('最新排序点「加载更多」用游标追加，重复 id 不重复渲染', async () => {
    fetchPostPage.mockResolvedValue(
      envelope(
        makePage({
          items: [makeItem(3), makeItem(4)],
          total: 4,
          nextCursor: 'c2',
          hasMore: true,
        }),
      ),
    )

    render(
      <PostFeed
        initialPage={makePage({ items: makeItems(3), total: 3, nextCursor: 'c1', hasMore: true })}
        sort="latest"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '加载更多' }))

    await waitFor(() => {
      expect(screen.getAllByRole('link', { name: /^帖子 \d+$/ })).toHaveLength(4)
    })

    expect(fetchPostPage).toHaveBeenCalledWith({ sort: 'latest', cursor: 'c1', tag: undefined })
  })

  it('计数排序点「加载更多」用页码追加', async () => {
    fetchPostPage.mockResolvedValue(
      envelope(makePage({ items: [makeItem(13)], page: 2, total: 13 })),
    )

    render(
      <PostFeed
        initialPage={makePage({ items: makeItems(12), total: 12, hasMore: true })}
        sort="upvotes"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '加载更多' }))

    await waitFor(() => {
      expect(fetchPostPage).toHaveBeenCalledWith({
        sort: 'upvotes',
        page: 2,
        tag: undefined,
      })
    })
  })

  it('追加期间显示 3 张骨架并禁用按钮', async () => {
    let resolveRequest: (response: Response) => void = () => {}
    fetchPostPage.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveRequest = resolve
      }),
    )

    render(
      <PostFeed
        initialPage={makePage({ items: makeItems(2), total: 2, nextCursor: 'c1', hasMore: true })}
        sort="latest"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '加载更多' }))

    expect(screen.getAllByTestId('post-skeleton')).toHaveLength(3)
    expect(screen.getByRole('button', { name: '加载中…' })).toBeDisabled()

    resolveRequest(envelope(makePage({ items: [], hasMore: false })))
    await waitFor(() => {
      expect(screen.queryByTestId('post-skeleton')).toBeNull()
    })
  })

  it('没有更多数据后显示「已经到底啦」并撤掉加载入口', async () => {
    fetchPostPage.mockResolvedValue(
      envelope(makePage({ items: [makeItem(3)], total: 3, hasMore: false })),
    )

    render(
      <PostFeed
        initialPage={makePage({ items: makeItems(2), total: 2, nextCursor: 'c1', hasMore: true })}
        sort="latest"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '加载更多' }))

    await waitFor(() => {
      expect(screen.getByText('已经到底啦')).toBeInTheDocument()
    })

    expect(screen.queryByRole('button', { name: '加载更多' })).toBeNull()
  })

  it('追加失败时保留已有条目并给出重试入口', async () => {
    fetchPostPage.mockRejectedValueOnce(new TypeError('fetch failed'))

    render(
      <PostFeed
        initialPage={makePage({ items: makeItems(2), total: 2, nextCursor: 'c1', hasMore: true })}
        sort="latest"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '加载更多' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('加载失败，请重试')
    expect(screen.getByRole('link', { name: '帖子 1' })).toBeInTheDocument()

    fetchPostPage.mockResolvedValueOnce(
      envelope(makePage({ items: [makeItem(3)], total: 3, hasMore: false })),
    )
    fireEvent.click(screen.getByRole('button', { name: '重试' }))

    await waitFor(() => {
      expect(screen.getByRole('link', { name: '帖子 3' })).toBeInTheDocument()
    })
  })

  it('空列表显示空态，不显示「已经到底啦」', () => {
    render(<PostFeed initialPage={makePage()} sort="latest" />)

    expect(screen.getByText('还没有攻略')).toBeInTheDocument()
    expect(screen.queryByText('已经到底啦')).toBeNull()
  })

  it('首屏就没有更多数据时不喊「到底」，也不显示加载入口', () => {
    render(<PostFeed initialPage={makePage({ items: makeItems(5), total: 5 })} sort="latest" />)

    expect(screen.queryByText('已经到底啦')).toBeNull()
    expect(screen.queryByRole('button', { name: '加载更多' })).toBeNull()
  })

  it('切换排序先清空列表并显示骨架，再把新地址交给路由', () => {
    render(
      <PostFeed
        initialPage={makePage({ items: makeItems(3), total: 3, nextCursor: 'c1', hasMore: true })}
        sort="latest"
        tag="food"
      />,
    )

    fireEvent.click(screen.getByRole('link', { name: '最热' }))

    expect(push).toHaveBeenCalledWith('/posts?sort=upvotes&tag=food')
    expect(screen.queryByRole('link', { name: '帖子 1' })).toBeNull()
    expect(screen.getAllByTestId('post-skeleton')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: '加载更多' })).toBeNull()
    expect(screen.queryByText('已经到底啦')).toBeNull()
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 })
  })

  it('点击当前排序不重载列表', () => {
    render(<PostFeed initialPage={makePage({ items: makeItems(2), total: 2 })} sort="latest" />)

    fireEvent.click(screen.getByRole('link', { name: '最新' }))

    expect(push).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: '帖子 1' })).toBeInTheDocument()
  })

  it('追加在途时切换排序：旧条目清空、只剩切换骨架', () => {
    // 请求永不落地，模拟追加还在路上时用户切了 Tab。
    fetchPostPage.mockReturnValue(new Promise<Response>(() => {}))

    render(
      <PostFeed
        initialPage={makePage({ items: makeItems(2), total: 2, nextCursor: 'c1', hasMore: true })}
        sort="latest"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '加载更多' }))
    fireEvent.click(screen.getByRole('link', { name: '最多讨论' }))

    expect(push).toHaveBeenCalledWith('/posts?sort=comments')
    expect(screen.queryByRole('link', { name: '帖子 1' })).toBeNull()
    expect(screen.getAllByTestId('post-skeleton')).toHaveLength(3)
  })

  it('页头显示总数，三个排序入口都在', () => {
    render(<PostFeed initialPage={makePage({ items: makeItems(1), total: 7 })} sort="latest" />)

    expect(screen.getByText('共 7 篇')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '最新' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: '最热' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '最多讨论' })).toBeInTheDocument()
  })
})
