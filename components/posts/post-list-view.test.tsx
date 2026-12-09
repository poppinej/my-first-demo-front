import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { PostListItem, PostPage } from '@/lib/api'

import PostListView from './post-list-view'

const ITEM: PostListItem = {
  id: '42',
  title: '北京三日',
  coverImage: '',
  publishedAt: '2026-12-01T08:00:00Z',
  tags: ['food'],
  authorId: '7',
  commentCount: 0,
  upCount: 0,
  collectCount: 0,
}

function makePage(overrides: Partial<PostPage> = {}): PostPage {
  return { items: [], page: 1, size: 12, total: 0, nextCursor: null, hasMore: false, ...overrides }
}

describe('PostListView', () => {
  it('完全没有帖子时展示空态与「写第一篇」入口', () => {
    render(<PostListView page={makePage()} />)

    expect(screen.getByText('还没有攻略')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '写第一篇' })).toHaveAttribute('href', '/posts/create')
  })

  it('筛选结果为空时提示该标签下没有攻略', () => {
    render(<PostListView page={makePage()} activeTag="food" />)

    expect(screen.getByText('该标签下还没有攻略')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '清除筛选' })).toHaveAttribute('href', '/posts')
  })

  it('页码超出末页时提示「本页没有帖子」并给出回第 1 页入口，总数仍为真实值', () => {
    render(<PostListView page={makePage({ page: 3, total: 13 })} />)

    expect(screen.getByText('本页没有帖子')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '回到第 1 页' })).toHaveAttribute('href', '/posts')
    expect(screen.getByText('共 13 篇')).toBeInTheDocument()
  })

  it('第 1 页禁用上一页，下一页链接带 page=2', () => {
    render(<PostListView page={makePage({ items: [ITEM], page: 1, total: 24 })} />)

    expect(screen.queryByRole('link', { name: '上一页' })).toBeNull()
    expect(screen.getByText('上一页')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('link', { name: '下一页' })).toHaveAttribute('href', '/posts?page=2')
  })

  it('末页禁用下一页，上一页链接带 page=1', () => {
    render(<PostListView page={makePage({ items: [ITEM], page: 2, total: 24 })} />)

    expect(screen.queryByRole('link', { name: '下一页' })).toBeNull()
    expect(screen.getByText('下一页')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('link', { name: '上一页' })).toHaveAttribute('href', '/posts?page=1')
  })

  it('筛选态下显示当前标签，翻页链接保留 tag', () => {
    render(<PostListView page={makePage({ page: 1, total: 24 })} activeTag="food" />)

    expect(screen.getByText('food')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '下一页' })).toHaveAttribute(
      'href',
      '/posts?page=2&tag=food',
    )
  })

  it('有帖子时渲染卡片', () => {
    render(<PostListView page={makePage({ items: [ITEM], total: 1 })} />)

    expect(screen.getByRole('link', { name: '北京三日' })).toHaveAttribute('href', '/posts/42')
  })

  it('有帖子时页头仍提供「写攻略」入口', () => {
    render(<PostListView page={makePage({ items: [ITEM], total: 1 })} />)

    expect(screen.getByRole('link', { name: '写攻略' })).toHaveAttribute('href', '/posts/create')
  })

  it('没有帖子时页头入口与空态入口同时存在', () => {
    render(<PostListView page={makePage()} />)

    expect(screen.getByRole('link', { name: '写攻略' })).toHaveAttribute('href', '/posts/create')
    expect(screen.getByRole('link', { name: '写第一篇' })).toHaveAttribute('href', '/posts/create')
  })
})
