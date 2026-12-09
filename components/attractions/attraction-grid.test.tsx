import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { AttractionListItem } from '@/lib/api'

import AttractionGrid from './attraction-grid'

const ITEMS: AttractionListItem[] = [
  {
    id: 'forbidden-city-palace',
    name: '故宫博物院',
    summary: '明清两代皇宫，中轴线上的建筑群。',
    imageUrl: '/attractions/attraction-1.jpg',
    rating: 4.9,
    citySlug: 'beijing',
    cityName: '北京',
    topic: 'history',
    url: 'https://example.com/attractions/forbidden-city-palace',
  },
  {
    id: 'west-lake-hangzhou',
    name: '杭州西湖',
    summary: '三面云山一面城，苏堤白堤串起湖上风光。',
    imageUrl: '/attractions/attraction-3.jpg',
    rating: 4.8,
    citySlug: 'hangzhou',
    cityName: '杭州',
    topic: 'nature',
    url: 'https://example.com/attractions/west-lake-hangzhou',
  },
]

describe('AttractionGrid', () => {
  it('渲染卡片的名称、简介、城市、主题与评分', () => {
    render(<AttractionGrid attractions={ITEMS} />)

    expect(screen.getAllByRole('link')).toHaveLength(2)
    expect(screen.getByText('故宫博物院')).toBeInTheDocument()
    expect(screen.getByText('明清两代皇宫，中轴线上的建筑群。')).toBeInTheDocument()
    expect(screen.getByText('北京 · 历史')).toBeInTheDocument()
    expect(screen.getByText('杭州 · 自然')).toBeInTheDocument()
    expect(screen.getByText('评分 4.9')).toHaveAttribute('aria-label', '评分 4.9（满分 5）')
    expect(screen.getByText('评分 4.8')).toBeInTheDocument()
  })

  it('整卡为新标签外链且可键盘聚焦，可访问名称保留城市、主题与评分', () => {
    render(<AttractionGrid attractions={ITEMS} />)

    const link = screen.getAllByRole('link', { name: /（在新标签页打开）/ })[0]
    expect(link).toHaveAccessibleName(/故宫博物院/)
    expect(link).toHaveAccessibleName(/北京 · 历史/)
    expect(link).toHaveAccessibleName(/评分 4\.9/)
    expect(link).toHaveAttribute('href', 'https://example.com/attractions/forbidden-city-palace')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link.className).toContain('focus-visible')
  })

  it('网格为移动端 1 列、md 起 2 列、lg 起 3 列', () => {
    render(<AttractionGrid attractions={ITEMS} />)

    const grid = screen.getByTestId('attraction-grid')
    expect(grid.className).toContain('grid-cols-1')
    expect(grid.className).toContain('md:grid-cols-2')
    expect(grid.className).toContain('lg:grid-cols-3')
  })

  it('单图失败时显示占位且文字信息仍可读，其余卡片不受影响', () => {
    render(<AttractionGrid attractions={ITEMS} />)

    fireEvent.error(screen.getByRole('img', { name: '故宫博物院' }))

    expect(screen.getByTestId('attraction-card-image-fallback')).toBeInTheDocument()
    expect(screen.getByText('故宫博物院')).toBeInTheDocument()
    expect(screen.getByText('评分 4.9')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '杭州西湖' })).toBeInTheDocument()
  })
})
