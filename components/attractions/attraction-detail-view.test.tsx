import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { AttractionDetail } from '@/lib/api'

import AttractionDetailView from './attraction-detail-view'

const DETAIL: AttractionDetail = {
  id: 'forbidden-city-palace',
  name: '故宫博物院',
  summary: '世界现存规模最大的古代宫殿建筑群。',
  description: '## 亮点\n\n明清两代皇宫。\n\n## 建议\n\n预留半天到一天。',
  imageUrl: '/attractions/attraction-1.jpg',
  rating: 4.9,
  citySlug: 'beijing',
  cityName: '北京',
  topic: 'history',
  address: '北京市东城区景山前街4号',
  openingHours: '08:30-17:00（周一闭馆）',
  ticketPrice: '60 元（旺季）',
  bookingUrl: 'https://example.com/attractions/forbidden-city-palace',
}

describe('AttractionDetailView', () => {
  it('渲染名称、城市与主题、评分、简介、Markdown 正文与实用信息', () => {
    render(<AttractionDetailView attraction={DETAIL} />)

    expect(screen.getByRole('heading', { level: 1, name: '故宫博物院' })).toBeInTheDocument()
    expect(screen.getByText('北京')).toBeInTheDocument()
    expect(screen.getByText('历史')).toBeInTheDocument()
    expect(screen.getByText('评分 4.9')).toBeInTheDocument()
    expect(screen.getByText('世界现存规模最大的古代宫殿建筑群。')).toBeInTheDocument()

    // Markdown 标题按语义渲染，而不是原样输出 ## 记号
    expect(screen.getByRole('heading', { level: 2, name: '亮点' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: '建议' })).toBeInTheDocument()

    expect(screen.getByText('北京市东城区景山前街4号')).toBeInTheDocument()
    expect(screen.getByText('08:30-17:00（周一闭馆）')).toBeInTheDocument()
    expect(screen.getByText('60 元（旺季）')).toBeInTheDocument()
  })

  it('预订外链在新标签页打开且带 noopener noreferrer', () => {
    render(<AttractionDetailView attraction={DETAIL} />)

    const booking = screen.getByRole('link', { name: /预订/ })
    expect(booking).toHaveAttribute('href', DETAIL.bookingUrl)
    expect(booking).toHaveAttribute('target', '_blank')
    expect(booking).toHaveAttribute('rel', 'noopener noreferrer')
    expect(booking).toHaveAccessibleName(/（在新标签页打开）/)
  })

  it('提供返回景点列表的站内链接', () => {
    render(<AttractionDetailView attraction={DETAIL} />)

    expect(screen.getByRole('link', { name: '返回景点列表' })).toHaveAttribute(
      'href',
      '/attractions',
    )
  })

  it('封面加载失败时渲染占位，名称与文字信息仍可读', () => {
    render(
      <AttractionDetailView
        attraction={{ ...DETAIL, imageUrl: 'https://example.com/missing.jpg' }}
      />,
    )

    fireEvent.error(screen.getByRole('img', { name: '故宫博物院' }))

    expect(screen.getByTestId('attraction-detail-image-fallback')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: '故宫博物院' })).toBeInTheDocument()
    expect(screen.getByText('北京市东城区景山前街4号')).toBeInTheDocument()
  })
})
