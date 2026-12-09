import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AttractionSummary } from '@/lib/api'

const { getAttractionsMock } = vi.hoisted(() => ({ getAttractionsMock: vi.fn() }))

vi.mock('@/lib/api', () => ({
  getAttractions: getAttractionsMock,
}))

import TopAttractions from './top-attractions'

const ATTRACTION: AttractionSummary = {
  id: 'forbidden-city-palace',
  name: '故宫博物院',
  imageUrl: '/attractions/attraction-1.jpg',
  rating: 4.9,
  url: 'https://example.com/attractions/forbidden-city-palace',
}

describe('TopAttractions', () => {
  beforeEach(() => {
    getAttractionsMock.mockReset()
  })

  it('按城市/主题参数取数并渲染景点', async () => {
    getAttractionsMock.mockResolvedValue([ATTRACTION])

    render(await TopAttractions({ city: 'beijing', topic: 'history' }))

    expect(getAttractionsMock).toHaveBeenCalledWith({ city: 'beijing', topic: 'history' })
    expect(screen.getByRole('link', { name: new RegExp(ATTRACTION.name) })).toHaveAttribute(
      'href',
      `/attractions/${ATTRACTION.id}`,
    )
  })

  it('接口返回空数组时显示空态', async () => {
    getAttractionsMock.mockResolvedValue([])

    render(await TopAttractions({}))

    expect(screen.getByText('暂无热门景点')).toBeInTheDocument()
  })

  it('请求失败时降级为空态，不抛错', async () => {
    getAttractionsMock.mockRejectedValue(new Error('后端不可用'))

    render(await TopAttractions({}))

    expect(screen.getByText('暂无热门景点')).toBeInTheDocument()
  })
})
