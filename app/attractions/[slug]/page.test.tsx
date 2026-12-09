import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getAttractionDetail: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  }),
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()

  return {
    ...actual,
    getAttractionDetail: mocks.getAttractionDetail,
  }
})

vi.mock('next/navigation', () => ({ notFound: mocks.notFound }))

// 重试入口是 Server Action，测试里不进入 next/cache。
vi.mock('./actions', () => ({ retryAttractionDetail: vi.fn(async () => {}) }))

import { ApiError, type AttractionDetail } from '@/lib/api'

import AttractionDetailPage, { generateMetadata } from './page'

const DETAIL: AttractionDetail = {
  id: 'forbidden-city-palace',
  name: '故宫博物院',
  summary: '世界现存规模最大的古代宫殿建筑群。',
  description: '## 亮点\n\n明清两代皇宫。',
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

function params(slug: string) {
  return { params: Promise.resolve({ slug }) }
}

describe('AttractionDetailPage', () => {
  beforeEach(() => {
    mocks.getAttractionDetail.mockReset()
    mocks.notFound.mockClear()
    mocks.getAttractionDetail.mockResolvedValue(DETAIL)
  })

  it('非法 slug 直接走 notFound，不请求后端', async () => {
    await expect(AttractionDetailPage(params('Not_A_Slug'))).rejects.toThrow('NEXT_NOT_FOUND')

    expect(mocks.notFound).toHaveBeenCalledTimes(1)
    expect(mocks.getAttractionDetail).not.toHaveBeenCalled()
  })

  it('后端返回 40400 时渲染 404，而不是错误态', async () => {
    mocks.getAttractionDetail.mockRejectedValue(new ApiError('请求的资源不存在', 40400))

    await expect(AttractionDetailPage(params('atlantis-palace'))).rejects.toThrow('NEXT_NOT_FOUND')

    expect(mocks.notFound).toHaveBeenCalledTimes(1)
  })

  it('后端不可达时渲染错误态与重试入口，而不是 404', async () => {
    mocks.getAttractionDetail.mockRejectedValue(new ApiError('无法连接到后端服务'))

    render(await AttractionDetailPage(params('forbidden-city-palace')))

    expect(mocks.notFound).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('无法连接到后端服务')
    expect(screen.getByRole('button', { name: '重试' })).toBeEnabled()
  })

  it('命中时渲染详情内容与返回列表入口', async () => {
    render(await AttractionDetailPage(params('forbidden-city-palace')))

    expect(mocks.getAttractionDetail).toHaveBeenCalledWith('forbidden-city-palace')
    expect(screen.getByRole('heading', { level: 1, name: '故宫博物院' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回景点列表' })).toHaveAttribute(
      'href',
      '/attractions',
    )
  })

  it('generateMetadata 返回景点名裸标题与非空描述，品牌后缀由根模板统一拼接', async () => {
    const metadata = await generateMetadata(params('forbidden-city-palace'))

    expect(metadata.title).toBe('故宫博物院')
    expect(metadata.description).toBeTruthy()
  })

  it('generateMetadata 在取数失败时回退兜底标题，不抛错', async () => {
    mocks.getAttractionDetail.mockRejectedValue(new ApiError('无法连接到后端服务'))

    const metadata = await generateMetadata(params('forbidden-city-palace'))

    expect(String(metadata.title)).toContain('景点')
  })
})
