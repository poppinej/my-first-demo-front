import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import HomeShell from './home-shell'

/** 六插槽固定顺序（与规格一致，顺序不随内容变化）。 */
const SLOT_LABELS = [
  'Hero 区',
  '平台功能导航',
  '运营卡片',
  '城市与主题筛选',
  '热门帖子',
  '热门景点',
]

function sectionLabels(container: HTMLElement): (string | null)[] {
  return Array.from(container.querySelectorAll('section')).map((el) =>
    el.getAttribute('aria-label'),
  )
}

describe('HomeShell', () => {
  it('六个插槽按固定顺序依序渲染', () => {
    const { container } = render(
      <HomeShell
        hero={<p>hero 内容</p>}
        platformNav={<p>导航内容</p>}
        opsCards={<p>运营内容</p>}
        cityTopicFilter={<p>筛选内容</p>}
        hotPosts={<p>帖子内容</p>}
        topAttractions={<p>景点内容</p>}
      />,
    )

    expect(sectionLabels(container)).toEqual(SLOT_LABELS)
    expect(screen.getByText('hero 内容')).toBeInTheDocument()
    expect(screen.getByText('导航内容')).toBeInTheDocument()
    expect(screen.getByText('运营内容')).toBeInTheDocument()
    expect(screen.getByText('筛选内容')).toBeInTheDocument()
    expect(screen.getByText('帖子内容')).toBeInTheDocument()
    expect(screen.getByText('景点内容')).toBeInTheDocument()
  })

  it('单个空插槽仅在该位置渲染骨架占位，其余区块不受影响', () => {
    const { container } = render(
      <HomeShell
        hero={<p>hero 内容</p>}
        platformNav={<p>导航内容</p>}
        opsCards={<p>运营内容</p>}
        cityTopicFilter={<p>筛选内容</p>}
        topAttractions={<p>景点内容</p>}
      />,
    )

    expect(sectionLabels(container)).toEqual(SLOT_LABELS)
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(1)
    expect(
      screen.getByRole('region', { name: '热门帖子' }).querySelector('[data-slot="skeleton"]'),
    ).not.toBeNull()
    expect(screen.getByText('hero 内容')).toBeInTheDocument()
  })

  it('hero 与 ops-cards 同时为空时分别渲染骨架，其余区块不受影响', () => {
    const { container } = render(
      <HomeShell
        platformNav={<p>导航内容</p>}
        cityTopicFilter={<p>筛选内容</p>}
        hotPosts={<p>帖子内容</p>}
        topAttractions={<p>景点内容</p>}
      />,
    )

    expect(sectionLabels(container)).toEqual(SLOT_LABELS)
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2)
    expect(
      screen.getByRole('region', { name: 'Hero 区' }).querySelector('[data-slot="skeleton"]'),
    ).not.toBeNull()
    expect(
      screen.getByRole('region', { name: '运营卡片' }).querySelector('[data-slot="skeleton"]'),
    ).not.toBeNull()
    expect(screen.getByText('筛选内容')).toBeInTheDocument()
    expect(screen.getByText('帖子内容')).toBeInTheDocument()
    expect(screen.getByText('景点内容')).toBeInTheDocument()
  })

  it('全部空插槽渲染六个骨架占位区块', () => {
    const { container } = render(<HomeShell />)

    expect(sectionLabels(container)).toEqual(SLOT_LABELS)
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(6)
    for (const label of SLOT_LABELS) {
      expect(
        screen.getByRole('region', { name: label }).querySelector('[data-slot="skeleton"]'),
      ).not.toBeNull()
    }
  })

  it('根节点为悬浮 AI 入口预留底部留白，避免遮挡最后区块', () => {
    const { container } = render(<HomeShell />)
    const root = container.firstElementChild as HTMLElement

    // 悬浮入口高 48px + 底部偏移 16/24px，留白需覆盖两者并留出间距。
    expect(root.className).toContain('pb-24')
  })

  it('响应式栅格：默认单列、桌面端启用多列类，内容区限宽居中', () => {
    const { container } = render(<HomeShell />)
    const root = container.firstElementChild as HTMLElement

    expect(root.className).toContain('max-w-6xl')
    expect(root.className).toContain('mx-auto')

    const grids = Array.from(root.querySelectorAll('.grid'))
    expect(grids.length).toBeGreaterThan(0)
    for (const grid of grids) {
      // <768px 单列
      expect(grid.className).toContain('grid-cols-1')
      // >=1024px 多列（md 断点起生效）
      expect(grid.className).toContain('md:grid-cols-2')
    }
  })
})
