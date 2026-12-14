import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { PostDetail } from '@/lib/api'

import PostDetailView from './post-detail-view'

const POST: PostDetail = {
  id: '42',
  title: '北京三日',
  content: '第一天去了故宫。',
  coverImage: '',
  tags: ['city-walk', 'food'],
  status: 'published',
  authorId: '7',
  authorName: '山野旅人',
  authorAvatar: 'https://cdn.example.com/u7.png',
  createdAt: '2026-12-01T07:00:00Z',
  updatedAt: '2026-12-01T07:30:00Z',
  publishedAt: '2026-12-01T08:00:00Z',
}

describe('PostDetailView', () => {
  it('渲染标题、正文、标签与发布时间', () => {
    render(<PostDetailView post={POST} isAuthor={false} />)

    expect(screen.getByRole('heading', { level: 1, name: '北京三日' })).toBeInTheDocument()
    expect(screen.getByText('第一天去了故宫。')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '#city-walk' })).toHaveAttribute(
      'href',
      '/posts?tag=city-walk',
    )
    expect(screen.getByText('2026-12-01 16:00')).toBeInTheDocument()
  })

  it('草稿状态以文本标记呈现，不只靠颜色', () => {
    render(<PostDetailView post={{ ...POST, status: 'draft', publishedAt: '' }} isAuthor />)

    expect(screen.getByText('草稿')).toBeInTheDocument()
  })

  it('无封面时不渲染封面区', () => {
    render(<PostDetailView post={POST} isAuthor={false} />)

    expect(screen.queryByRole('img', { name: '北京三日' })).toBeNull()
  })

  it('正文上方展示作者名与头像，作者名不是链接', () => {
    render(<PostDetailView post={POST} isAuthor={false} />)

    const author = screen.getByText('山野旅人')
    const content = screen.getByText('第一天去了故宫。')

    expect(author.closest('a')).toBeNull()
    expect(author.compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('img', { name: '山野旅人 的头像' })).toHaveAttribute(
      'src',
      'https://cdn.example.com/u7.png',
    )
  })

  it('作者头像加载失败时切为首字符占位', () => {
    render(<PostDetailView post={POST} isAuthor={false} />)

    fireEvent.error(screen.getByRole('img', { name: '山野旅人 的头像' }))

    expect(screen.getByRole('img', { name: '头像预览（图片未加载）' })).toHaveTextContent('山')
    expect(screen.getByText('山野旅人')).toBeInTheDocument()
  })

  it('有封面时渲染以标题为描述的封面图', () => {
    render(
      <PostDetailView
        post={{ ...POST, coverImage: 'https://example.com/cover.jpg' }}
        isAuthor={false}
      />,
    )

    expect(screen.getByRole('img', { name: '北京三日' })).toHaveAttribute(
      'src',
      'https://example.com/cover.jpg',
    )
  })

  it('非作者不渲染作者操作区', () => {
    render(
      <PostDetailView post={POST} isAuthor={false} actions={<button type="button">编辑</button>} />,
    )

    expect(screen.queryByRole('button', { name: '编辑' })).toBeNull()
  })

  it('作者可见操作区', () => {
    render(<PostDetailView post={POST} isAuthor actions={<button type="button">编辑</button>} />)

    expect(screen.getByRole('button', { name: '编辑' })).toBeInTheDocument()
  })
})
