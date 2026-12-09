import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import PostListView, { EmptyState } from './post-list-view'

describe('PostListView（页头）', () => {
  it('显示标题、总数与「写攻略」入口', () => {
    render(<PostListView total={7} />)

    expect(screen.getByRole('heading', { name: '旅行攻略' })).toBeInTheDocument()
    expect(screen.getByText('共 7 篇')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '写攻略' })).toHaveAttribute('href', '/posts/create')
  })

  it('筛选态下显示当前标签与清除入口', () => {
    render(<PostListView total={3} activeTag="food" />)

    expect(screen.getByText('food')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '清除筛选' })).toHaveAttribute('href', '/posts')
  })

  it('未筛选时不出现「当前筛选」', () => {
    render(<PostListView total={3} />)

    expect(screen.queryByText('当前筛选：')).toBeNull()
  })
})

describe('EmptyState', () => {
  it('完全没有帖子时展示空态与「写第一篇」入口', () => {
    render(<EmptyState />)

    expect(screen.getByText('还没有攻略')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '写第一篇' })).toHaveAttribute('href', '/posts/create')
  })

  it('筛选结果为空时提示该标签下没有攻略', () => {
    render(<EmptyState activeTag="food" />)

    expect(screen.getByText('该标签下还没有攻略')).toBeInTheDocument()
  })

  it('页码越界那支空态已随 page 参数退役', () => {
    render(<EmptyState />)

    expect(screen.queryByText('本页没有帖子')).toBeNull()
    expect(screen.queryByText('回到第 1 页')).toBeNull()
  })
})
