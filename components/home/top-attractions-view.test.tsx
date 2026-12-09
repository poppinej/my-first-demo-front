import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { AttractionSummary } from '@/lib/api'

import TopAttractionsView from './top-attractions-view'

const ATTRACTIONS: AttractionSummary[] = [
  {
    id: 'forbidden-city-palace',
    name: '故宫博物院',
    imageUrl: '/attractions/attraction-1.jpg',
    rating: 4.9,
    url: 'https://example.com/attractions/forbidden-city-palace',
  },
  {
    id: 'terracotta-warriors',
    name: '秦始皇兵马俑',
    imageUrl: '/attractions/attraction-4.jpg',
    rating: 4.8,
    url: 'https://example.com/attractions/terracotta-warriors',
  },
  {
    id: 'great-wall-mutianyu',
    name: '慕田峪长城',
    imageUrl: '/attractions/attraction-2.jpg',
    rating: 4.7,
    url: 'https://example.com/attractions/great-wall-mutianyu',
  },
  {
    id: 'west-lake-hangzhou',
    name: '杭州西湖',
    imageUrl: '/attractions/attraction-3.jpg',
    rating: 4.6,
    url: 'https://example.com/attractions/west-lake-hangzhou',
  },
  {
    id: 'bund-night-walk',
    name: '上海外滩',
    imageUrl: '/attractions/attraction-1.jpg',
    rating: 4.5,
    url: 'https://example.com/attractions/bund-night-walk',
  },
  {
    id: 'chengdu-panda-base',
    name: '成都大熊猫繁育研究基地',
    imageUrl: '/attractions/attraction-2.jpg',
    rating: 4.4,
    url: 'https://example.com/attractions/chengdu-panda-base',
  },
  {
    id: 'huashan-peak',
    name: '华山',
    imageUrl: '/attractions/attraction-3.jpg',
    rating: 4.3,
    url: 'https://example.com/attractions/huashan-peak',
  },
  {
    id: 'nanluoguxiang-hutong',
    name: '南锣鼓巷',
    imageUrl: '/attractions/attraction-4.jpg',
    rating: 4.2,
    url: 'https://example.com/attractions/nanluoguxiang-hutong',
  },
]

describe('TopAttractionsView', () => {
  it('渲染 8 张卡片的名称、配图与评分', () => {
    render(<TopAttractionsView attractions={ATTRACTIONS} />)

    expect(
      screen
        .getAllByRole('link')
        .filter((link) => link.getAttribute('href')?.startsWith('/attractions/')),
    ).toHaveLength(8)
    expect(screen.getByText('故宫博物院')).toBeInTheDocument()
    expect(screen.getByText('南锣鼓巷')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '故宫博物院' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '华山' })).toBeInTheDocument()
    expect(screen.getByText('评分 4.9')).toBeInTheDocument()
    expect(screen.getByText('评分 4.2')).toBeInTheDocument()
    expect(screen.getByText('评分 4.9')).toHaveAttribute('aria-label', '评分 4.9（满分 5）')
  })

  it('整卡为站内详情链接且可键盘聚焦', () => {
    render(<TopAttractionsView attractions={ATTRACTIONS} />)

    const link = screen.getByRole('link', { name: /故宫博物院/ })
    expect(link).toHaveAttribute('href', '/attractions/forbidden-city-palace')
    expect(link).not.toHaveAttribute('target')
    expect(link).not.toHaveAttribute('rel')
    expect(link.className).toContain('focus-visible')
  })

  it('网格为移动端 2 列、桌面 4 列', () => {
    render(<TopAttractionsView attractions={ATTRACTIONS} />)

    const grid = screen.getByTestId('top-attractions-grid')
    expect(grid.className).toContain('grid-cols-2')
    expect(grid.className).toContain('md:grid-cols-4')
  })

  it('空数组显示空态文案且不渲染卡片，入口链接仍在', () => {
    render(<TopAttractionsView attractions={[]} />)

    expect(screen.getByText('暂无热门景点')).toBeInTheDocument()
    expect(
      screen
        .queryAllByRole('link')
        .filter((link) => link.getAttribute('href')?.startsWith('/attractions/')),
    ).toHaveLength(0)
    expect(screen.getByRole('link', { name: '查看全部景点' })).toBeInTheDocument()
  })

  it('提供指向列表页的「查看全部景点」入口且可键盘聚焦', () => {
    render(<TopAttractionsView attractions={ATTRACTIONS} />)

    const link = screen.getByRole('link', { name: '查看全部景点' })
    expect(link).toHaveAttribute('href', '/attractions')
    expect(link.className).toContain('focus-visible')
  })

  it('空态仍渲染「查看全部景点」入口', () => {
    render(<TopAttractionsView attractions={[]} />)

    expect(screen.getByRole('link', { name: '查看全部景点' })).toHaveAttribute(
      'href',
      '/attractions',
    )
  })

  it('图片加载失败时显示占位且名称评分仍可读', () => {
    render(<TopAttractionsView attractions={[ATTRACTIONS[0]]} />)

    fireEvent.error(screen.getByRole('img', { name: '故宫博物院' }))

    expect(screen.getByTestId('attraction-image-fallback')).toBeInTheDocument()
    expect(screen.getByText('故宫博物院')).toBeInTheDocument()
    expect(screen.getByText('评分 4.9')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /故宫博物院/ })).toBeInTheDocument()
  })
})
