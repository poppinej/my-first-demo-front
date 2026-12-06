import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

// 会话读取依赖 next/headers 的 cookies()，单元测试直接按未登录注入。
vi.mock('@/lib/session', () => ({
  getCurrentUser: vi.fn(async () => null),
}))

vi.mock('@/components/home/hero', () => ({
  default: () => <div data-testid="hero-stub" />,
}))

vi.mock('@/components/home/platform-nav', () => ({
  default: () => <div data-testid="platform-nav-stub" />,
}))

vi.mock('@/components/home/ops-cards', () => ({
  default: () => <div data-testid="ops-cards-stub" />,
}))

vi.mock('@/components/home/hot-posts', () => ({
  default: ({ city, topic }: { city?: string; topic?: string }) => (
    <div data-testid="hot-posts-stub" data-city={city ?? ''} data-topic={topic ?? ''} />
  ),
}))

vi.mock('@/components/home/top-attractions', () => ({
  default: ({ city, topic }: { city?: string; topic?: string }) => (
    <div data-testid="top-attractions-stub" data-city={city ?? ''} data-topic={topic ?? ''} />
  ),
}))

vi.mock('@/components/home/ai-entry', () => ({
  default: () => <div data-testid="ai-entry-stub" />,
}))

import HomePage from './page'

describe('HomePage 筛选器装配', () => {
  it('筛选器进入专属插槽，位于运营卡片与热门帖子之间且不再是骨架', async () => {
    render(await HomePage({ searchParams: Promise.resolve({}) }))

    const filter = screen.getByRole('region', { name: '城市与主题筛选' })

    expect(within(filter).getByRole('combobox', { name: '城市' })).toBeInTheDocument()
    expect(within(filter).getByRole('combobox', { name: '主题' })).toBeInTheDocument()
    expect(filter.querySelector('[data-slot="skeleton"]')).toBeNull()

    const opsCards = screen.getByTestId('ops-cards-stub')
    const hotPosts = screen.getByTestId('hot-posts-stub')

    expect(opsCards.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(filter.compareDocumentPosition(hotPosts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('合法 city/topic 原样透传给两个联动区块与筛选器', async () => {
    render(await HomePage({ searchParams: Promise.resolve({ city: 'beijing', topic: 'food' }) }))

    for (const testId of ['hot-posts-stub', 'top-attractions-stub']) {
      expect(screen.getByTestId(testId)).toHaveAttribute('data-city', 'beijing')
      expect(screen.getByTestId(testId)).toHaveAttribute('data-topic', 'food')
    }

    expect(
      within(screen.getByRole('region', { name: '城市与主题筛选' })).getByRole('combobox', {
        name: '城市',
      }),
    ).toHaveTextContent('北京')
  })

  it('非法城市值不透传给联动区块，筛选器回落「全部」', async () => {
    render(await HomePage({ searchParams: Promise.resolve({ city: 'atlantis' }) }))

    for (const testId of ['hot-posts-stub', 'top-attractions-stub']) {
      expect(screen.getByTestId(testId)).toHaveAttribute('data-city', '')
    }

    expect(
      within(screen.getByRole('region', { name: '城市与主题筛选' })).getByRole('combobox', {
        name: '城市',
      }),
    ).toHaveTextContent('全部')
  })

  it('合法与非法并存时只透传合法维度', async () => {
    render(
      await HomePage({
        searchParams: Promise.resolve({ city: 'beijing', topic: 'not-a-topic' }),
      }),
    )

    for (const testId of ['hot-posts-stub', 'top-attractions-stub']) {
      expect(screen.getByTestId(testId)).toHaveAttribute('data-city', 'beijing')
      expect(screen.getByTestId(testId)).toHaveAttribute('data-topic', '')
    }
  })
})
