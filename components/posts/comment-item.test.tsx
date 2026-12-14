import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ push: vi.fn() }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }))

import CommentItem, { type CommentItemData } from './comment-item'

const ROOT: CommentItemData = {
  id: '100',
  parentCommentId: null,
  authorId: '900',
  authorName: '用户123456',
  authorAvatar: '',
  content: '第一行\n第二行',
  createdAt: '2026-12-09T12:00:00.000Z',
  deleted: false,
  replyCount: 0,
  replies: [],
}

const OWNER_ID = '900'

function renderItem(comment: CommentItemData, currentUserId: string | null = OWNER_ID) {
  return render(
    <CommentItem
      comment={comment}
      currentUserId={currentUserId ?? undefined}
      loginHref="/login?next=%2Fposts%2F42"
      onSubmitReply={vi.fn().mockResolvedValue(null)}
      onDelete={vi.fn().mockResolvedValue(null)}
    />,
  )
}

describe('CommentItem', () => {
  beforeEach(() => {
    mocks.push.mockReset()
  })

  it('渲染首字徽标、展示名、保留换行的正文与本地时间', () => {
    renderItem(ROOT)

    expect(screen.getByText('用')).toBeInTheDocument()
    expect(screen.getByText('用户123456')).toBeInTheDocument()
    expect(screen.getByText('第一行\n第二行', { normalizer: (value) => value })).toBeInTheDocument()
    expect(screen.getByText('2026-12-09 20:00')).toBeInTheDocument()
  })

  it('有头像地址时渲染以作者名为描述的头像图', () => {
    renderItem({
      ...ROOT,
      authorName: '山野旅人',
      authorAvatar: 'https://cdn.example.com/u900.png',
    })

    expect(screen.getByRole('img', { name: '山野旅人 的头像' })).toHaveAttribute(
      'src',
      'https://cdn.example.com/u900.png',
    )
    expect(screen.getByText('山野旅人')).toBeInTheDocument()
  })

  it('没有头像地址时走首字占位，不发图片请求', () => {
    renderItem(ROOT)

    expect(screen.getByRole('img', { name: '头像预览' })).toHaveTextContent('用')
    expect(screen.queryByRole('img', { name: '用户123456 的头像' })).toBeNull()
  })

  it('只有本人评论出现删除入口', () => {
    const { unmount } = renderItem(ROOT)
    expect(screen.getByRole('button', { name: '删除' })).toBeInTheDocument()
    unmount()

    renderItem({ ...ROOT, authorId: '901' })
    expect(screen.queryByRole('button', { name: '删除' })).not.toBeInTheDocument()
  })

  it('已删除的顶层评论只显示占位与回复', () => {
    renderItem({
      ...ROOT,
      authorId: null,
      authorName: null,
      content: null,
      deleted: true,
      replies: [{ ...ROOT, id: '101', authorName: '用户654321', content: '回复内容' }],
    })

    expect(screen.getByText('该评论已删除')).toBeInTheDocument()
    expect(screen.queryByText('用户123456')).not.toBeInTheDocument()
    expect(screen.queryByText('第一行\n第二行')).not.toBeInTheDocument()
    expect(screen.getByText('回复内容')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '删除' })).not.toBeInTheDocument()
  })

  it('点击回复展开内联输入框', () => {
    renderItem({ ...ROOT, authorId: '901' })

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '回复' }))

    expect(screen.getByRole('textbox')).toBeInTheDocument()
  })

  it('匿名点击回复跳登录而不展开输入框', () => {
    renderItem({ ...ROOT, authorId: '901' }, null)

    fireEvent.click(screen.getByRole('button', { name: '回复' }))

    expect(mocks.push).toHaveBeenCalledWith('/login?next=%2Fposts%2F42')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('回复内联展示在父评论下并显示回复数', () => {
    renderItem({
      ...ROOT,
      replies: [
        { ...ROOT, id: '101', authorId: '901', authorName: '用户654321', content: '先到' },
        { ...ROOT, id: '102', authorId: '902', authorName: '用户777888', content: '后到' },
      ],
    })

    expect(screen.getByText('2 条回复')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('先到'),
      expect.stringContaining('后到'),
    ])
  })
})
