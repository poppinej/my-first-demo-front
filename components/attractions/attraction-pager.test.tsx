import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import AttractionPager from './attraction-pager'

describe('AttractionPager', () => {
  it('第一页只有下一页链接，保留筛选参数', () => {
    render(<AttractionPager page={1} hasMore city="beijing" topic="history" />)

    expect(screen.getByRole('link', { name: '下一页' })).toHaveAttribute(
      'href',
      '/attractions?page=2&city=beijing&topic=history',
    )
    expect(screen.queryByRole('link', { name: '上一页' })).toBeNull()
    expect(screen.getByText('上一页')).toHaveAttribute('aria-disabled', 'true')
  })

  it('中间页双向链接：上一页回到第 1 页时不带 page 参数', () => {
    render(<AttractionPager page={2} hasMore city="hangzhou" />)

    expect(screen.getByRole('link', { name: '上一页' })).toHaveAttribute(
      'href',
      '/attractions?city=hangzhou',
    )
    expect(screen.getByRole('link', { name: '下一页' })).toHaveAttribute(
      'href',
      '/attractions?page=3&city=hangzhou',
    )
  })

  it('末页不渲染下一页链接，禁用态带 aria-disabled', () => {
    render(<AttractionPager page={2} hasMore={false} />)

    expect(screen.queryByRole('link', { name: '下一页' })).toBeNull()
    expect(screen.getByText('下一页')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('link', { name: '上一页' })).toHaveAttribute('href', '/attractions')
  })

  it('无筛选时下一页链接只带 page 参数', () => {
    render(<AttractionPager page={1} hasMore />)

    expect(screen.getByRole('link', { name: '下一页' })).toHaveAttribute(
      'href',
      '/attractions?page=2',
    )
  })
})
