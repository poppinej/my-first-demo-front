import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import PlatformNav from './platform-nav'
import type { PlatformEntry } from './platforms'

const OPEN_SUFFIX = '（在新标签页打开）'

const TWO_PLATFORMS: PlatformEntry[] = [
  { id: 'alpha', name: 'Alpha', url: 'https://alpha.example.com', description: '甲平台' },
  { id: 'beta', name: 'Beta', url: 'https://beta.example.com' },
]

const FOUR_PLATFORMS: PlatformEntry[] = [
  ...TWO_PLATFORMS,
  { id: 'gamma', name: 'Gamma', url: 'https://gamma.example.com' },
  { id: 'delta', name: 'Delta', url: 'https://delta.example.com' },
]

describe('PlatformNav', () => {
  it('默认渲染三张平台入口卡片，含名称、简介与图标', () => {
    const { container } = render(<PlatformNav />)

    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(3)

    for (const name of ['YouTube', 'Reddit', 'X']) {
      expect(screen.getByText(name)).toBeInTheDocument()
      expect(screen.getByRole('link', { name: `${name}${OPEN_SUFFIX}` })).toBeInTheDocument()
    }

    expect(screen.getByText('视频平台，创作者内容聚合')).toBeInTheDocument()
    expect(container.querySelectorAll('a svg')).toHaveLength(3)
  })

  it('按实际传入项数渲染，不做数量校验', () => {
    const { rerender } = render(<PlatformNav platforms={TWO_PLATFORMS} />)
    expect(screen.getAllByRole('link')).toHaveLength(2)

    rerender(<PlatformNav platforms={FOUR_PLATFORMS} />)
    expect(screen.getAllByRole('link')).toHaveLength(4)
  })

  it('整卡为新标签外链，带 noopener noreferrer 安全属性', () => {
    render(<PlatformNav />)

    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\//)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link.getAttribute('rel')).toContain('noopener')
      expect(link.getAttribute('rel')).toContain('noreferrer')
    }
  })

  it('默认三个平台指向各自官方 https 地址', () => {
    render(<PlatformNav />)

    const expected = [
      ['YouTube', 'https://www.youtube.com'],
      ['Reddit', 'https://www.reddit.com'],
      ['X', 'https://x.com'],
    ]

    for (const [name, url] of expected) {
      expect(screen.getByRole('link', { name: `${name}${OPEN_SUFFIX}` })).toHaveAttribute(
        'href',
        url,
      )
    }
  })

  it('链接可通过键盘聚焦', () => {
    render(<PlatformNav />)

    for (const link of screen.getAllByRole('link')) {
      expect(link.tabIndex).toBe(0)
    }
  })

  it('条目缺图标时渲染兜底占位图标，链接仍可用', () => {
    render(
      <PlatformNav
        platforms={[{ id: 'no-icon', name: 'NoIcon', url: 'https://no-icon.example.com' }]}
      />,
    )

    const link = screen.getByRole('link', { name: `NoIcon${OPEN_SUFFIX}` })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link.querySelector('[data-testid="platform-icon-fallback"]')).not.toBeNull()
  })

  it('响应式三列栅格与悬停反馈', () => {
    const { container } = render(<PlatformNav />)
    const root = container.firstElementChild as HTMLElement

    expect(root.className).toContain('grid-cols-1')
    expect(root.className).toContain('md:grid-cols-3')

    for (const link of screen.getAllByRole('link')) {
      expect(link.querySelector('.hover\\:ring-foreground\\/25')).not.toBeNull()
    }
  })
})
