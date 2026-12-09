import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { PostListItem } from '@/lib/api'

import PostCard from './post-card'

const POST: PostListItem = {
  id: '42',
  title: '北京三日',
  coverImage: 'https://example.com/cover.jpg',
  publishedAt: '2026-12-01T08:00:00Z',
  tags: ['city-walk', 'food'],
  authorId: '7',
  commentCount: 0,
  upCount: 0,
  collectCount: 0,
}

describe('PostCard', () => {
  it('标题链接进入详情，发布时间按上海时区展示', () => {
    render(<PostCard post={POST} />)

    expect(screen.getByRole('link', { name: '北京三日' })).toHaveAttribute('href', '/posts/42')
    expect(screen.getByText('2026-12-01 16:00')).toBeInTheDocument()
  })

  it('每个标签链接到以该标签筛选的第一页', () => {
    render(<PostCard post={POST} />)

    expect(screen.getByRole('link', { name: '#city-walk' })).toHaveAttribute(
      'href',
      '/posts?tag=city-walk',
    )
    expect(screen.getByRole('link', { name: '#food' })).toHaveAttribute('href', '/posts?tag=food')
  })

  it('有封面时渲染以标题为描述的封面图', () => {
    render(<PostCard post={POST} />)

    expect(screen.getByRole('img', { name: '北京三日' })).toHaveAttribute('src', POST.coverImage)
  })

  it('无封面时不渲染封面区，标题仍在', () => {
    render(<PostCard post={{ ...POST, coverImage: '' }} />)

    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByRole('link', { name: '北京三日' })).toBeInTheDocument()
  })

  it('卡片底部展示赞、评论与收藏三项计数', () => {
    render(<PostCard post={{ ...POST, upCount: 12, commentCount: 3, collectCount: 2 }} />)

    expect(screen.getByText('12 个赞')).toBeInTheDocument()
    expect(screen.getByText('3 条评论')).toBeInTheDocument()
    expect(screen.getByText('2 次收藏')).toBeInTheDocument()
  })

  it('收藏数为 0 时不渲染收藏项，赞与评论仍在', () => {
    render(<PostCard post={{ ...POST, upCount: 12, commentCount: 3, collectCount: 0 }} />)

    expect(screen.queryByText(/次收藏/)).toBeNull()
    expect(screen.getByText('12 个赞')).toBeInTheDocument()
    expect(screen.getByText('3 条评论')).toBeInTheDocument()
  })

  it('赞与评论为 0 时仍展示这两项', () => {
    render(<PostCard post={{ ...POST, upCount: 0, commentCount: 0, collectCount: 0 }} />)

    expect(screen.getByText('0 个赞')).toBeInTheDocument()
    expect(screen.getByText('0 条评论')).toBeInTheDocument()
  })

  it('计数超过 999 时以缩写展示', () => {
    render(<PostCard post={{ ...POST, upCount: 1234 }} />)

    expect(screen.getByText('1.2k')).toBeInTheDocument()
  })

  it('统计项不是按钮或链接，卡片内跳转入口仍是标题与标签', () => {
    render(<PostCard post={{ ...POST, upCount: 12, collectCount: 2 }} />)

    expect(screen.queryAllByRole('button')).toHaveLength(0)
    expect(screen.getAllByRole('link')).toHaveLength(1 + POST.tags.length)
  })
})
