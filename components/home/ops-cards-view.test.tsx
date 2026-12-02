import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { OpsCard } from '@/lib/api'

import OpsCardsView from './ops-cards-view'

const CARDS: OpsCard[] = [
  {
    id: 'spring',
    title: '春日踏青',
    imageUrl: '/ops/ops-card-spring.jpg',
    linkUrl: 'https://example.com/spring',
  },
  {
    id: 'summer',
    title: '夏日避暑',
    imageUrl: '/ops/ops-card-summer.jpg',
    linkUrl: 'https://example.com/summer',
  },
  {
    id: 'autumn',
    title: '秋色地图',
    imageUrl: '/ops/ops-card-autumn.jpg',
    linkUrl: 'https://example.com/autumn',
  },
]

describe('OpsCardsView', () => {
  it('渲染卡片标题、图片与新标签外链', () => {
    render(<OpsCardsView cards={CARDS} />)

    expect(screen.getAllByRole('link')).toHaveLength(3)

    const link = screen.getByRole('link', { name: '春日踏青（在新标签页打开）' })
    expect(link).toHaveAttribute('href', 'https://example.com/spring')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')

    expect(screen.getByRole('img', { name: '春日踏青' })).toBeInTheDocument()
    expect(screen.getByText('夏日避暑')).toBeInTheDocument()
    expect(screen.getByText('秋色地图')).toBeInTheDocument()
  })

  it('空数组不渲染任何内容', () => {
    const { container } = render(<OpsCardsView cards={[]} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('根节点为移动端单列、桌面多列栅格', () => {
    const { container } = render(<OpsCardsView cards={CARDS} />)

    const root = container.firstElementChild as HTMLElement
    expect(root.className).toContain('grid-cols-1')
    expect(root.className).toContain('md:grid-cols-3')
  })

  it('图片加载失败时显示占位且标题链接仍可用', () => {
    render(<OpsCardsView cards={[CARDS[0]]} />)

    fireEvent.error(screen.getByRole('img', { name: '春日踏青' }))

    expect(screen.getByTestId('ops-card-image-fallback')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '春日踏青（在新标签页打开）' })).toBeInTheDocument()
  })
})
