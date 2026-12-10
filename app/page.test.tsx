import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getCityOptionsMock } = vi.hoisted(() => ({
  getCityOptionsMock: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  getCityOptions: getCityOptionsMock,
}))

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

/** 城市真源返回值（5 城，含杭州），由 getCityOptions mock 提供。 */
const CITY_OPTIONS = [
  { slug: 'beijing', name: '北京' },
  { slug: 'shanghai', name: '上海' },
  { slug: 'chengdu', name: '成都' },
  { slug: 'xian', name: '西安' },
  { slug: 'hangzhou', name: '杭州' },
]

describe('HomePage 筛选器装配', () => {
  beforeEach(() => {
    getCityOptionsMock.mockReset()
    getCityOptionsMock.mockResolvedValue(CITY_OPTIONS)
  })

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

  it('真源新增城市（hangzhou）原样透传并回显', async () => {
    render(await HomePage({ searchParams: Promise.resolve({ city: 'hangzhou' }) }))

    for (const testId of ['hot-posts-stub', 'top-attractions-stub']) {
      expect(screen.getByTestId(testId)).toHaveAttribute('data-city', 'hangzhou')
    }

    expect(
      within(screen.getByRole('region', { name: '城市与主题筛选' })).getByRole('combobox', {
        name: '城市',
      }),
    ).toHaveTextContent('杭州')
  })

  it('城市真源不可用时隐藏城市组且 city 不透传', async () => {
    getCityOptionsMock.mockRejectedValue(new Error('cities unavailable'))

    render(await HomePage({ searchParams: Promise.resolve({ city: 'beijing' }) }))

    for (const testId of ['hot-posts-stub', 'top-attractions-stub']) {
      expect(screen.getByTestId(testId)).toHaveAttribute('data-city', '')
    }

    const filter = screen.getByRole('region', { name: '城市与主题筛选' })
    expect(within(filter).queryByRole('combobox', { name: '城市' })).not.toBeInTheDocument()
    expect(within(filter).getByRole('combobox', { name: '主题' })).toBeInTheDocument()
  })

  it('城市真源为空数组时同样隐藏城市组且 city 不透传', async () => {
    getCityOptionsMock.mockResolvedValue([])

    render(await HomePage({ searchParams: Promise.resolve({ city: 'beijing' }) }))

    for (const testId of ['hot-posts-stub', 'top-attractions-stub']) {
      expect(screen.getByTestId(testId)).toHaveAttribute('data-city', '')
    }

    const filter = screen.getByRole('region', { name: '城市与主题筛选' })
    expect(within(filter).queryByRole('combobox', { name: '城市' })).not.toBeInTheDocument()
    expect(within(filter).getByRole('combobox', { name: '主题' })).toBeInTheDocument()
  })
})
