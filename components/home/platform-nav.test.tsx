import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import PlatformNav from './platform-nav'
import type { PlatformEntry } from './platforms'

const OPEN_SUFFIX = '（在新标签页打开）'

const TWO_PLATFORMS: PlatformEntry[] = [
  {
    kind: 'external',
    id: 'alpha',
    name: 'Alpha',
    url: 'https://alpha.example.com',
    description: '甲平台',
  },
  { kind: 'external', id: 'beta', name: 'Beta', url: 'https://beta.example.com' },
]

const FIVE_PLATFORMS: PlatformEntry[] = [
  ...TWO_PLATFORMS,
  { kind: 'external', id: 'gamma', name: 'Gamma', url: 'https://gamma.example.com' },
  { kind: 'external', id: 'delta', name: 'Delta', url: 'https://delta.example.com' },
  { kind: 'external', id: 'epsilon', name: 'Epsilon', url: 'https://epsilon.example.com' },
]

/** 外链项：唯一带 `target="_blank"` 的那部分。 */
function externalLinks(): HTMLElement[] {
  return screen.getAllByRole('link').filter((link) => link.getAttribute('target') === '_blank')
}

describe('PlatformNav', () => {
  it('默认渲染四张入口卡片：一张站内攻略 + 三个外链平台', () => {
    const { container } = render(<PlatformNav />)

    expect(screen.getAllByRole('link')).toHaveLength(4)

    for (const name of ['YouTube', 'Reddit', 'X']) {
      expect(screen.getByText(name)).toBeInTheDocument()
      expect(screen.getByRole('link', { name: `${name}${OPEN_SUFFIX}` })).toBeInTheDocument()
    }

    expect(screen.getByRole('link', { name: '社区攻略' })).toHaveAttribute('href', '/posts')
    expect(screen.getByText('站内长文，真实行程与经验')).toBeInTheDocument()
    expect(container.querySelectorAll('a svg')).toHaveLength(4)
  })

  it('按实际传入项数渲染，不做数量校验', () => {
    const { rerender } = render(<PlatformNav platforms={TWO_PLATFORMS} />)
    expect(screen.getAllByRole('link')).toHaveLength(2)

    rerender(<PlatformNav platforms={FIVE_PLATFORMS} />)
    expect(screen.getAllByRole('link')).toHaveLength(5)
  })

  it('外链入口整卡为新标签外链，带 noopener noreferrer 安全属性', () => {
    render(<PlatformNav />)

    expect(externalLinks()).toHaveLength(3)

    for (const link of externalLinks()) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\//)
      expect(link.getAttribute('rel')).toContain('noopener')
      expect(link.getAttribute('rel')).toContain('noreferrer')
    }
  })

  it('站内入口同标签导航，无 target 与「在新标签页打开」文案', () => {
    render(<PlatformNav />)

    const internal = screen.getByRole('link', { name: '社区攻略' })

    expect(internal).toHaveAttribute('href', '/posts')
    expect(internal).not.toHaveAttribute('target')
    expect(internal.getAttribute('aria-label')).not.toContain(OPEN_SUFFIX)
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

  it('两类入口都是可聚焦的链接元素，可键盘触发', () => {
    render(<PlatformNav />)

    for (const link of screen.getAllByRole('link')) {
      expect(link.tagName).toBe('A')
      expect(link.tabIndex).toBe(0)
    }
  })

  it('条目缺图标时渲染兜底占位图标，外链仍可用', () => {
    render(
      <PlatformNav
        platforms={[
          { kind: 'external', id: 'no-icon', name: 'NoIcon', url: 'https://no-icon.example.com' },
        ]}
      />,
    )

    const link = screen.getByRole('link', { name: `NoIcon${OPEN_SUFFIX}` })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link.querySelector('[data-testid="platform-icon-fallback"]')).not.toBeNull()
  })

  it('响应式栅格为单列 / 两列 / 四列，悬停有反馈', () => {
    const { container } = render(<PlatformNav />)
    const root = container.firstElementChild as HTMLElement

    expect(root.className).toContain('grid-cols-1')
    expect(root.className).toContain('md:grid-cols-2')
    expect(root.className).toContain('lg:grid-cols-4')

    for (const link of screen.getAllByRole('link')) {
      expect(link.querySelector('.hover\\:ring-foreground\\/25')).not.toBeNull()
    }
  })
})
