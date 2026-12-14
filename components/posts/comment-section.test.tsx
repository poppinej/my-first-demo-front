import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  createComment: vi.fn(),
  deleteComment: vi.fn(),
  fetchComments: vi.fn(),
  push: vi.fn(),
}))

vi.mock('@/lib/interactions-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/interactions-client')>()

  return {
    ...actual,
    createComment: mocks.createComment,
    deleteComment: mocks.deleteComment,
    fetchComments: mocks.fetchComments,
  }
})

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }))

import type { Comment, CommentPage } from '@/lib/api'

import CommentSection from './comment-section'

const CURRENT_USER = '900'

function comment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: '10',
    parentCommentId: null,
    authorId: '901',
    authorName: '用户000001',
    authorAvatar: null,
    content: '已有评论',
    createdAt: '2026-12-09T12:00:00.000Z',
    deleted: false,
    replyCount: 0,
    replies: [],
    ...overrides,
  }
}

function page(items: Comment[], overrides: Partial<CommentPage> = {}): CommentPage {
  return { items, page: 1, size: 20, total: items.length, ...overrides }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => {}

  return {
    promise: new Promise<T>((done) => {
      resolve = done
    }),
    resolve: (value) => resolve(value),
  }
}

function renderSection(overrides: Partial<ComponentProps<typeof CommentSection>> = {}) {
  return render(
    <CommentSection
      postId="42"
      initialPage={page([comment()])}
      currentUserId={CURRENT_USER}
      isAuthenticated
      {...overrides}
    />,
  )
}

describe('CommentSection', () => {
  beforeEach(() => {
    mocks.createComment.mockReset()
    mocks.deleteComment.mockReset()
    mocks.fetchComments.mockReset()
    mocks.push.mockReset()
  })

  it('发表成功后新评论出现在最前并替换为服务端返回的作者名', async () => {
    const pending = deferred<Response>()
    mocks.createComment.mockReturnValue(pending.promise)

    renderSection()

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '新评论' } })
    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    expect(screen.getByText('发布中…')).toBeInTheDocument()

    const placeholder = screen.getByText('发布中…').closest('li')
    const existing = screen.getByText('已有评论').closest('li')

    expect(
      Boolean(
        placeholder &&
        existing &&
        placeholder.compareDocumentPosition(existing) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true)

    pending.resolve(
      jsonResponse({
        code: 0,
        message: 'ok',
        data: comment({
          id: '11',
          authorId: CURRENT_USER,
          authorName: '用户900000',
          content: '新评论',
        }),
      }),
    )

    await waitFor(() => expect(screen.queryByText('发布中…')).not.toBeInTheDocument())
    expect(screen.getByText('用户900000')).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveValue('')
  })

  it('回复顶层评论后该评论的回复数加一', async () => {
    mocks.createComment.mockResolvedValue(
      jsonResponse({
        code: 0,
        message: 'ok',
        data: comment({
          id: '55',
          parentCommentId: '10',
          authorId: CURRENT_USER,
          authorName: '用户900000',
          content: '第一条回复',
        }),
      }),
    )

    renderSection()

    fireEvent.click(screen.getByRole('button', { name: '回复' }))
    fireEvent.change(screen.getByRole('textbox', { name: '写下你的回复…' }), {
      target: { value: '第一条回复' },
    })
    fireEvent.click(screen.getByRole('button', { name: '发表回复' }))

    await waitFor(() => expect(screen.getByText('1 条回复')).toBeInTheDocument())
    expect(screen.getByText('第一条回复')).toBeInTheDocument()
    expect(mocks.createComment).toHaveBeenCalledWith(
      '42',
      expect.objectContaining({ content: '第一条回复', parentCommentId: '10' }),
    )
  })

  it('删除本人评论需两步确认，取消不发请求，确认后移除', async () => {
    mocks.deleteComment.mockResolvedValue(jsonResponse({ code: 0, message: 'ok', data: null }))

    renderSection({
      initialPage: page([comment({ id: '20', authorId: CURRENT_USER, content: '我的评论' })]),
    })

    fireEvent.click(screen.getByRole('button', { name: '删除' }))
    expect(screen.getByRole('group', { name: '确认删除评论' })).toBeInTheDocument()
    expect(mocks.deleteComment).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '取消' }))
    expect(screen.queryByRole('group', { name: '确认删除评论' })).not.toBeInTheDocument()
    expect(screen.getByText('我的评论')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '删除' }))
    fireEvent.click(screen.getByRole('button', { name: '确认删除' }))

    await waitFor(() => expect(screen.queryByText('我的评论')).not.toBeInTheDocument())
    expect(mocks.deleteComment).toHaveBeenCalledWith('20')
  })

  it('删除有回复的本人评论后以占位保留回复', async () => {
    mocks.deleteComment.mockResolvedValue(jsonResponse({ code: 0, message: 'ok', data: null }))

    renderSection({
      initialPage: page([
        comment({
          id: '20',
          authorId: CURRENT_USER,
          content: '我的评论',
          replies: [comment({ id: '21', content: '别人回复' })],
        }),
      ]),
    })

    fireEvent.click(screen.getByRole('button', { name: '删除' }))
    fireEvent.click(screen.getByRole('button', { name: '确认删除' }))

    await waitFor(() => expect(screen.getByText('该评论已删除')).toBeInTheDocument())
    expect(screen.getByText('别人回复')).toBeInTheDocument()
  })

  it('未登录渲染登录链接且没有输入框', () => {
    renderSection({ isAuthenticated: false, currentUserId: undefined })

    expect(screen.getByRole('link', { name: '去登录' })).toHaveAttribute(
      'href',
      '/login?next=%2Fposts%2F42',
    )
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('发表失败时展示响应 message 且不保留占位', async () => {
    mocks.createComment.mockResolvedValue(
      jsonResponse({ code: 50000, message: '评论服务暂不可用', data: null }, 500),
    )

    renderSection()

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '会失败的评论' } })
    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('评论服务暂不可用'))
    expect(screen.queryByText('发布中…')).not.toBeInTheDocument()
  })

  it('首屏失败显示重试，重试成功后展示列表', async () => {
    mocks.fetchComments.mockResolvedValue(
      jsonResponse({
        code: 0,
        message: 'ok',
        data: page([comment({ id: '30', content: '重试后的评论' })]),
      }),
    )

    renderSection({
      initialPage: null,
      initialError: '评论加载失败，请稍后再试',
    })

    expect(screen.getByRole('alert')).toHaveTextContent('评论加载失败，请稍后再试')
    expect(screen.queryByText('还没有评论，来说点什么吧')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '重试' }))

    await waitFor(() => expect(screen.getByText('重试后的评论')).toBeInTheDocument())
    expect(mocks.fetchComments).toHaveBeenCalledWith('42', 1)
  })
})
