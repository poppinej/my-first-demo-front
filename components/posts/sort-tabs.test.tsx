import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import SortTabs from './sort-tabs'

describe('SortTabs', () => {
  it('三个入口按最新、最热、最多讨论的顺序出现', () => {
    render(<SortTabs activeSort="latest" />)

    const links = screen.getAllByRole('link')

    expect(links.map((link) => link.textContent)).toEqual(['最新', '最热', '最多讨论'])
  })

  it('最新排序省略 sort 参数，计数排序显式带上', () => {
    render(<SortTabs activeSort="latest" />)

    expect(screen.getByRole('link', { name: '最新' })).toHaveAttribute('href', '/posts')
    expect(screen.getByRole('link', { name: '最热' })).toHaveAttribute(
      'href',
      '/posts?sort=upvotes',
    )
    expect(screen.getByRole('link', { name: '最多讨论' })).toHaveAttribute(
      'href',
      '/posts?sort=comments',
    )
  })

  it('有标签筛选时三个入口都保留 tag', () => {
    render(<SortTabs activeSort="upvotes" tag="food" />)

    expect(screen.getByRole('link', { name: '最新' })).toHaveAttribute('href', '/posts?tag=food')
    expect(screen.getByRole('link', { name: '最热' })).toHaveAttribute(
      'href',
      '/posts?sort=upvotes&tag=food',
    )
    expect(screen.getByRole('link', { name: '最多讨论' })).toHaveAttribute(
      'href',
      '/posts?sort=comments&tag=food',
    )
  })

  it('只有当前排序项带 aria-current，其余不带', () => {
    render(<SortTabs activeSort="comments" />)

    expect(screen.getByRole('link', { name: '最多讨论' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: '最新' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: '最热' })).not.toHaveAttribute('aria-current')
  })

  it('当前排序项用主色高亮', () => {
    render(<SortTabs activeSort="upvotes" />)

    expect(screen.getByRole('link', { name: '最热' }).className).toContain('bg-primary')
    expect(screen.getByRole('link', { name: '最新' }).className).not.toContain('bg-primary')
  })
})
