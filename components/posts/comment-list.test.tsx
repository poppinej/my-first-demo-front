import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

import type { CommentItemData } from './comment-item'
import CommentList from './comment-list'

function comment(id: string, content: string, replies: CommentItemData[] = []): CommentItemData {
  return {
    id,
    parentCommentId: null,
    authorId: '900',
    authorName: '用户123456',
    authorAvatar: null,
    content,
    createdAt: '2026-12-09T12:00:00.000Z',
    deleted: false,
    replyCount: replies.length,
    replies,
  }
}

const BASE_PROPS = {
  currentUserId: '900',
  loginHref: '/login?next=%2Fposts%2F42',
  onSubmitReply: vi.fn().mockResolvedValue(null),
  onDelete: vi.fn().mockResolvedValue(null),
}

function renderList(overrides: Partial<ComponentProps<typeof CommentList>> = {}) {
  return render(
    <CommentList items={[]} hasMore={false} onLoadMore={vi.fn()} {...BASE_PROPS} {...overrides} />,
  )
}

function isBefore(first: HTMLElement, second: HTMLElement): boolean {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
}

describe('CommentList', () => {
  it('顶层按传入顺序展示，回复内联并按正序排列', () => {
    renderList({
      items: [
        comment('2', '较新的评论', [comment('21', '先到的回复'), comment('22', '后到的回复')]),
        comment('1', '较早的评论'),
      ],
    })

    expect(isBefore(screen.getByText('较新的评论'), screen.getByText('较早的评论'))).toBe(true)
    expect(isBefore(screen.getByText('先到的回复'), screen.getByText('后到的回复'))).toBe(true)
    expect(screen.getByText('2 条回复')).toBeInTheDocument()
  })

  it('无评论时展示空态文案', () => {
    renderList()

    expect(screen.getByText('还没有评论，来说点什么吧')).toBeInTheDocument()
  })

  it('加载更多触发回调，追加后按 id 去重且加载完收起入口', () => {
    const onLoadMore = vi.fn()
    const { rerender } = renderList({ items: [comment('1', '评论A')], hasMore: true, onLoadMore })

    fireEvent.click(screen.getByRole('button', { name: '加载更多' }))
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    rerender(
      <CommentList
        items={[comment('1', '评论A'), comment('2', '评论B'), comment('2', '评论B')]}
        hasMore
        onLoadMore={onLoadMore}
        {...BASE_PROPS}
      />,
    )

    expect(screen.getAllByText('评论B')).toHaveLength(1)
    expect(isBefore(screen.getByText('评论A'), screen.getByText('评论B'))).toBe(true)

    rerender(
      <CommentList
        items={[comment('1', '评论A'), comment('2', '评论B')]}
        hasMore={false}
        onLoadMore={onLoadMore}
        {...BASE_PROPS}
      />,
    )

    expect(screen.queryByRole('button', { name: '加载更多' })).not.toBeInTheDocument()
  })

  it('加载中禁用入口', () => {
    renderList({ items: [comment('1', '评论A')], hasMore: true, loadingMore: true })

    expect(screen.getByRole('button', { name: '加载中…' })).toBeDisabled()
  })

  it('加载失败显示可读文案与重试入口', () => {
    const onLoadMore = vi.fn()
    renderList({
      items: [comment('1', '评论A')],
      hasMore: true,
      error: '加载失败，请稍后再试',
      onLoadMore,
    })

    expect(screen.getByRole('alert')).toHaveTextContent('加载失败，请稍后再试')
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    expect(screen.getByText('评论A')).toBeInTheDocument()
  })
})
