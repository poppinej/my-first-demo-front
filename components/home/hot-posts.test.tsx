import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { HotPostSummary } from '@/lib/api'

const { getHotPostsMock } = vi.hoisted(() => ({ getHotPostsMock: vi.fn() }))

vi.mock('@/lib/api', () => ({
  getHotPosts: getHotPostsMock,
}))

import HotPosts from './hot-posts'

const POST: HotPostSummary = {
  id: 'p1',
  title: '成都火锅本地人推荐',
  source: 'reddit',
  heatScore: 980,
  url: 'https://example.com/posts/p1',
}

describe('HotPosts', () => {
  beforeEach(() => {
    getHotPostsMock.mockReset()
  })

  it('按城市/主题参数取数并渲染帖子', async () => {
    getHotPostsMock.mockResolvedValue([POST])

    render(await HotPosts({ city: 'chengdu', topic: 'food' }))

    expect(getHotPostsMock).toHaveBeenCalledWith({ city: 'chengdu', topic: 'food' })
    expect(
      screen.getByRole('link', { name: `${POST.title}（在新标签页打开）` }),
    ).toBeInTheDocument()
  })

  it('接口返回空数组时显示空态', async () => {
    getHotPostsMock.mockResolvedValue([])

    render(await HotPosts({}))

    expect(screen.getByText('暂无热门帖子')).toBeInTheDocument()
  })

  it('请求失败时降级为空态，不抛错', async () => {
    getHotPostsMock.mockRejectedValue(new Error('后端不可用'))

    render(await HotPosts({}))

    expect(screen.getByText('暂无热门帖子')).toBeInTheDocument()
  })
})
