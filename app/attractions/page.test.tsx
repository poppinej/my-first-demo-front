import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getAttractionList, getCityOptions } = vi.hoisted(() => ({
  getAttractionList: vi.fn(),
  getCityOptions: vi.fn(),
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()

  return { ...actual, getAttractionList, getCityOptions }
})

// 重试入口是 Server Action，测试里不进入 next/cache。
vi.mock('./actions', () => ({ retryAttractions: vi.fn(async () => {}) }))

// 筛选器依赖路由上下文；单元测试里没有 App Router。
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/attractions',
  useSearchParams: () => new URLSearchParams(),
}))

import type { AttractionPage, CityOption } from '@/lib/api'

import AttractionsPage, { metadata } from './page'

const CITY_OPTIONS: CityOption[] = [
  { slug: 'beijing', name: '北京' },
  { slug: 'shanghai', name: '上海' },
  { slug: 'chengdu', name: '成都' },
  { slug: 'xian', name: '西安' },
  { slug: 'hangzhou', name: '杭州' },
]

const PAGE: AttractionPage = {
  items: [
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
  ],
  page: 1,
  size: 12,
  total: 1,
  hasMore: false,
}

const EMPTY_PAGE: AttractionPage = { items: [], page: 1, size: 12, total: 0, hasMore: false }

describe('AttractionsPage', () => {
  beforeEach(() => {
    getAttractionList.mockReset()
    getCityOptions.mockReset()
    getAttractionList.mockResolvedValue(PAGE)
    getCityOptions.mockResolvedValue(CITY_OPTIONS)
  })

  it('缺省取第 1 页且不携带筛选参数', async () => {
    render(await AttractionsPage({ searchParams: Promise.resolve({}) }))

    expect(getAttractionList).toHaveBeenCalledWith({ page: 1, city: undefined, topic: undefined })
    expect(screen.getByRole('heading', { level: 1, name: '全部景点' })).toBeInTheDocument()
    expect(screen.getByText('故宫博物院')).toBeInTheDocument()
  })

  it('合法筛选原样透传后端', async () => {
    render(
      await AttractionsPage({
        searchParams: Promise.resolve({ city: 'beijing', topic: 'history' }),
      }),
    )

    expect(getAttractionList).toHaveBeenCalledWith({ page: 1, city: 'beijing', topic: 'history' })
  })

  it('不在城市选项内的取值按未筛选处理，不透传后端', async () => {
    render(await AttractionsPage({ searchParams: Promise.resolve({ city: 'atlantis' }) }))

    expect(getAttractionList).toHaveBeenCalledWith({ page: 1, city: undefined, topic: undefined })
  })

  it('主题只接受四个固定取值，其余不透传', async () => {
    render(await AttractionsPage({ searchParams: Promise.resolve({ topic: 'shopping' }) }))

    expect(getAttractionList).toHaveBeenCalledWith({ page: 1, city: undefined, topic: undefined })
  })

  it('非法页码回落到第 1 页，合法页码透传', async () => {
    const { unmount } = render(
      await AttractionsPage({ searchParams: Promise.resolve({ page: 'abc' }) }),
    )
    expect(getAttractionList).toHaveBeenLastCalledWith({
      page: 1,
      city: undefined,
      topic: undefined,
    })
    unmount()

    render(await AttractionsPage({ searchParams: Promise.resolve({ page: '2' }) }))
    expect(getAttractionList).toHaveBeenLastCalledWith({
      page: 2,
      city: undefined,
      topic: undefined,
    })
  })

  it('非纯数字或超上界的页码按第 1 页处理', async () => {
    const { unmount } = render(
      await AttractionsPage({ searchParams: Promise.resolve({ page: '2abc' }) }),
    )
    expect(getAttractionList).toHaveBeenLastCalledWith({
      page: 1,
      city: undefined,
      topic: undefined,
    })
    unmount()

    render(await AttractionsPage({ searchParams: Promise.resolve({ page: '999999999999' }) }))
    expect(getAttractionList).toHaveBeenLastCalledWith({
      page: 1,
      city: undefined,
      topic: undefined,
    })
  })

  it('城市选项取不到时降级为仅主题筛选，city 按未筛选处理', async () => {
    getCityOptions.mockRejectedValue(new Error('城市选项不可用'))

    render(
      await AttractionsPage({
        searchParams: Promise.resolve({ city: 'beijing', topic: 'history' }),
      }),
    )

    expect(getAttractionList).toHaveBeenCalledWith({ page: 1, city: undefined, topic: 'history' })
    expect(screen.queryByRole('combobox', { name: '城市' })).toBeNull()
    expect(screen.getByRole('combobox', { name: '主题' })).toBeInTheDocument()
  })

  it('城市下拉来自接口返回的选项（含杭州）', async () => {
    render(await AttractionsPage({ searchParams: Promise.resolve({}) }))

    fireEvent.click(screen.getByRole('combobox', { name: '城市' }))

    expect(screen.getByRole('option', { name: '杭州' })).toBeInTheDocument()
  })

  it('后端不可达时渲染错误态与重试入口，而不是空态', async () => {
    getAttractionList.mockRejectedValue(new Error('无法连接到后端服务'))

    render(await AttractionsPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole('alert')).toHaveTextContent('无法连接到后端服务')
    expect(screen.getByRole('button', { name: '重试' })).toBeEnabled()
    expect(screen.queryByText('还没有景点')).toBeNull()
  })

  it('筛选无结果时展示空态与「清除筛选」入口', async () => {
    getAttractionList.mockResolvedValue(EMPTY_PAGE)

    render(await AttractionsPage({ searchParams: Promise.resolve({ city: 'beijing' }) }))

    expect(screen.getByText('没有符合条件的景点')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '清除筛选' })).toHaveAttribute('href', '/attractions')
  })

  it('无筛选的空集不展示「清除筛选」入口', async () => {
    getAttractionList.mockResolvedValue(EMPTY_PAGE)

    render(await AttractionsPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByText('还没有景点')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '清除筛选' })).toBeNull()
  })

  it('存在下一页时渲染保留筛选的翻页链接', async () => {
    getAttractionList.mockResolvedValue({ ...PAGE, total: 30, hasMore: true })

    render(
      await AttractionsPage({
        searchParams: Promise.resolve({ city: 'beijing', topic: 'history' }),
      }),
    )

    expect(screen.getByRole('link', { name: '下一页' })).toHaveAttribute(
      'href',
      '/attractions?page=2&city=beijing&topic=history',
    )
    expect(screen.queryByRole('link', { name: '上一页' })).toBeNull()
  })

  it('第二页渲染上一页链接，末页不渲染下一页链接', async () => {
    getAttractionList.mockResolvedValue({ ...PAGE, page: 2, total: 20, hasMore: false })

    render(await AttractionsPage({ searchParams: Promise.resolve({ page: '2', city: 'beijing' }) }))

    expect(screen.getByRole('link', { name: '上一页' })).toHaveAttribute(
      'href',
      '/attractions?city=beijing',
    )
    expect(screen.queryByRole('link', { name: '下一页' })).toBeNull()
    expect(screen.getByText('下一页')).toHaveAttribute('aria-disabled', 'true')
  })

  it('超出末页时提示本页无更多并提供返回第 1 页入口', async () => {
    getAttractionList.mockResolvedValue({ ...EMPTY_PAGE, page: 99, total: 10 })

    render(
      await AttractionsPage({ searchParams: Promise.resolve({ page: '99', city: 'beijing' }) }),
    )

    expect(screen.getByText('这一页没有更多景点了')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回第 1 页' })).toHaveAttribute(
      'href',
      '/attractions?city=beijing',
    )
    expect(screen.queryByText('还没有景点')).toBeNull()
    expect(screen.queryByText('没有符合条件的景点')).toBeNull()
  })

  it('提供非空的页面标题与描述 metadata', () => {
    expect(metadata.title).toBeTruthy()
    expect(metadata.description).toBeTruthy()
  })
})
