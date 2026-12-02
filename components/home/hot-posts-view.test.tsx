import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { HotPostSummary } from '@/lib/api'

import HotPostsView from './hot-posts-view'

const POSTS: HotPostSummary[] = [
  {
    id: 'p1',
    title: '成都火锅本地人推荐：避开游客店的 5 家老馆子',
    source: 'reddit',
    heatScore: 980,
    url: 'https://example.com/posts/p1',
  },
  {
    id: 'p2',
    title: '北京胡同漫步路线',
    source: 'youtube',
    heatScore: 910,
    url: 'https://example.com/posts/p2',
  },
  {
    id: 'p3',
    title: '上海外滩夜景机位',
    source: 'reddit',
    heatScore: 860,
    url: 'https://example.com/posts/p3',
  },
  {
    id: 'p4',
    title: '华山一日徒步攻略',
    source: 'reddit',
    heatScore: 820,
    url: 'https://example.com/posts/p4',
  },
  {
    id: 'p5',
    title: '北京烤鸭早餐清单',
    source: 'youtube',
    heatScore: 780,
    url: 'https://example.com/posts/p5',
  },
]

describe('HotPostsView', () => {
  it('渲染 5 行帖子的标题、来源与热度', () => {
    render(<HotPostsView posts={POSTS} />)

    expect(screen.getAllByRole('link')).toHaveLength(5)
    expect(screen.getByText(POSTS[0].title)).toBeInTheDocument()
    expect(screen.getAllByText('Reddit').length).toBeGreaterThan(0)
    expect(screen.getAllByText('YouTube').length).toBeGreaterThan(0)
    expect(screen.getByText('热度 980')).toBeInTheDocument()
    expect(screen.getByText('热度 780')).toBeInTheDocument()
  })

  it('每行为新标签外链且可键盘聚焦', () => {
    render(<HotPostsView posts={POSTS} />)

    const link = screen.getByRole('link', { name: `${POSTS[0].title}（在新标签页打开）` })
    expect(link).toHaveAttribute('href', POSTS[0].url)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link.className).toContain('focus-visible')
  })

  it('空数组显示空态文案且不渲染列表行', () => {
    render(<HotPostsView posts={[]} />)

    expect(screen.getByText('暂无热门帖子')).toBeInTheDocument()
    expect(screen.queryAllByRole('link')).toHaveLength(0)
  })

  it('长标题使用换行截断样式，避免横向溢出', () => {
    render(<HotPostsView posts={[POSTS[0]]} />)

    expect(screen.getByText(POSTS[0].title).className).toContain('line-clamp-2')
    const link = screen.getByRole('link', { name: `${POSTS[0].title}（在新标签页打开）` })
    expect(link.className).toContain('min-w-0')
  })
})
