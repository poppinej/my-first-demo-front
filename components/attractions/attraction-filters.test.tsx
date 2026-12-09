import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { pushMock, searchParamsMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  searchParamsMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/attractions',
  useSearchParams: () => searchParamsMock(),
}))

import type { CityOption } from '@/lib/api'

import AttractionFilters from './attraction-filters'

const CITIES: CityOption[] = [
  { slug: 'beijing', name: '北京' },
  { slug: 'hangzhou', name: '杭州' },
]

function setQuery(query: string) {
  searchParamsMock.mockReturnValue(new URLSearchParams(query))
}

function openSelect(name: string) {
  fireEvent.click(screen.getByRole('combobox', { name }))
}

function chooseOption(name: string) {
  fireEvent.click(screen.getByRole('option', { name }))
}

describe('AttractionFilters', () => {
  beforeEach(() => {
    pushMock.mockReset()
    searchParamsMock.mockReset()
    setQuery('')
  })

  it('城市下拉渲染「全部」与接口返回的选项', () => {
    render(<AttractionFilters cities={CITIES} />)

    openSelect('城市')

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['全部', '北京', '杭州'])
  })

  it('主题下拉固定四个取值', () => {
    render(<AttractionFilters cities={CITIES} />)

    openSelect('主题')

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['全部', '历史', '自然', '城市漫步', '美食'])
  })

  it('城市选项缺失时隐藏城市维度，主题仍可用', () => {
    render(<AttractionFilters cities={null} />)

    expect(screen.queryByRole('combobox', { name: '城市' })).toBeNull()
    expect(screen.getByRole('combobox', { name: '主题' })).toBeInTheDocument()
  })

  it('选择城市写入 URL 并清除页码', () => {
    setQuery('page=3&topic=history')
    render(<AttractionFilters cities={CITIES} selectedTopic="history" />)

    openSelect('城市')
    chooseOption('北京')

    expect(pushMock).toHaveBeenCalledWith('/attractions?topic=history&city=beijing')
  })

  it('选择主题保留城市参数并清除页码', () => {
    setQuery('page=2&city=hangzhou')
    render(<AttractionFilters cities={CITIES} selectedCity="hangzhou" />)

    openSelect('主题')
    chooseOption('历史')

    expect(pushMock).toHaveBeenCalledWith('/attractions?city=hangzhou&topic=history')
  })

  it('切回「全部」只删除该维度参数', () => {
    setQuery('city=hangzhou&topic=history')
    render(<AttractionFilters cities={CITIES} selectedCity="hangzhou" selectedTopic="history" />)

    openSelect('城市')
    chooseOption('全部')

    expect(pushMock).toHaveBeenCalledWith('/attractions?topic=history')
  })

  it('重置删除筛选与页码', () => {
    setQuery('page=2&city=hangzhou&topic=history')
    render(<AttractionFilters cities={CITIES} selectedCity="hangzhou" selectedTopic="history" />)

    fireEvent.click(screen.getByRole('button', { name: '重置' }))

    expect(pushMock).toHaveBeenCalledWith('/attractions')
  })

  it('无筛选时重置不可用，有筛选时可用', () => {
    const { rerender } = render(<AttractionFilters cities={CITIES} />)

    expect(screen.getByRole('button', { name: '重置' })).toBeDisabled()

    rerender(<AttractionFilters cities={CITIES} selectedCity="beijing" />)

    expect(screen.getByRole('button', { name: '重置' })).toBeEnabled()
  })

  it('展示当前选中项的标签，未知值回落「全部」', () => {
    render(<AttractionFilters cities={CITIES} selectedCity="atlantis" selectedTopic="history" />)

    expect(screen.getByRole('combobox', { name: '城市' })).toHaveTextContent('全部')
    expect(screen.getByRole('combobox', { name: '主题' })).toHaveTextContent('历史')
  })
})
