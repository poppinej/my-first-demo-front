import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { pushMock, searchParamsMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  searchParamsMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/',
  useSearchParams: () => searchParamsMock(),
}))

import CityTopicFilter from './city-topic-filter'

function setQuery(query: string) {
  searchParamsMock.mockReturnValue(new URLSearchParams(query))
}

function openSelect(name: string) {
  fireEvent.click(screen.getByRole('combobox', { name }))
}

function chooseOption(name: string) {
  fireEvent.click(screen.getByRole('option', { name }))
}

const CITY_LABELS = ['北京', '上海', '成都', '西安']
const TOPIC_LABELS = ['美食', '历史', '自然', '城市漫步']

describe('CityTopicFilter', () => {
  beforeEach(() => {
    pushMock.mockReset()
    searchParamsMock.mockReset()
    setQuery('')
  })

  it('城市下拉渲染「全部」与全部城市选项', () => {
    render(<CityTopicFilter />)

    openSelect('城市')

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['全部', ...CITY_LABELS])
  })

  it('主题下拉渲染「全部」与全部主题选项', () => {
    render(<CityTopicFilter />)

    openSelect('主题')

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['全部', ...TOPIC_LABELS])
  })

  it('选择城市后写入 URL 查询参数', () => {
    render(<CityTopicFilter />)

    openSelect('城市')
    chooseOption('北京')

    expect(pushMock).toHaveBeenCalledWith('/?city=beijing')
  })

  it('选择主题后写入 URL 查询参数', () => {
    render(<CityTopicFilter />)

    openSelect('主题')
    chooseOption('美食')

    expect(pushMock).toHaveBeenCalledWith('/?topic=food')
  })

  it('双维度并存并保留其余查询参数', () => {
    setQuery('from=nav&city=beijing')
    render(<CityTopicFilter selectedCity="beijing" />)

    openSelect('主题')
    chooseOption('美食')

    expect(pushMock).toHaveBeenCalledWith('/?from=nav&city=beijing&topic=food')
  })

  it('切回「全部」只删除该维度参数', () => {
    setQuery('city=beijing&topic=food')
    render(<CityTopicFilter selectedCity="beijing" selectedTopic="food" />)

    openSelect('城市')
    chooseOption('全部')

    expect(pushMock).toHaveBeenCalledWith('/?topic=food')
  })

  it('重置删除两个参数', () => {
    setQuery('city=beijing&topic=food')
    render(<CityTopicFilter selectedCity="beijing" selectedTopic="food" />)

    fireEvent.click(screen.getByRole('button', { name: '重置' }))

    expect(pushMock).toHaveBeenCalledWith('/')
  })

  it('无筛选时重置不可用，有筛选时可用', () => {
    const { rerender } = render(<CityTopicFilter />)

    expect(screen.getByRole('button', { name: '重置' })).toBeDisabled()

    rerender(<CityTopicFilter selectedCity="beijing" />)

    expect(screen.getByRole('button', { name: '重置' })).toBeEnabled()
  })

  it('展示当前选中项的标签，未知值回落「全部」', () => {
    render(<CityTopicFilter selectedCity="beijing" selectedTopic="atlantis" />)

    expect(screen.getByRole('combobox', { name: '城市' })).toHaveTextContent('北京')
    expect(screen.getByRole('combobox', { name: '主题' })).toHaveTextContent('全部')
  })

  it('选项列表使用 listbox 语义', () => {
    render(<CityTopicFilter />)

    openSelect('城市')

    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(5)
  })

  it('根节点为移动端纵向堆叠、md 起横向排列', () => {
    const { container } = render(<CityTopicFilter />)
    const root = container.firstElementChild as HTMLElement

    expect(root.className).toContain('flex-col')
    expect(root.className).toContain('md:flex-row')
    expect(root.className).not.toContain('sm:flex-row')
  })
})
