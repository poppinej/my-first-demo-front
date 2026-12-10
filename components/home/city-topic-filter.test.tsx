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

/** 城市真源返回值（5 城，含杭州），由调用方传入组件。 */
const CITY_OPTIONS = [
  { value: 'beijing', label: '北京' },
  { value: 'shanghai', label: '上海' },
  { value: 'chengdu', label: '成都' },
  { value: 'xian', label: '西安' },
  { value: 'hangzhou', label: '杭州' },
]
const CITY_LABELS = ['北京', '上海', '成都', '西安', '杭州']
const TOPIC_LABELS = ['美食', '历史', '自然', '城市漫步']

describe('CityTopicFilter', () => {
  beforeEach(() => {
    pushMock.mockReset()
    searchParamsMock.mockReset()
    setQuery('')
  })

  it('城市下拉渲染「全部」与传入的全部城市选项（含真源新增城市）', () => {
    render(<CityTopicFilter cities={CITY_OPTIONS} />)

    openSelect('城市')

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['全部', ...CITY_LABELS])
  })

  it('主题下拉渲染「全部」与全部主题选项', () => {
    render(<CityTopicFilter cities={CITY_OPTIONS} />)

    openSelect('主题')

    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['全部', ...TOPIC_LABELS])
  })

  it('cities 为 null 时隐藏城市组，主题与重置仍可用', () => {
    setQuery('topic=food')
    render(<CityTopicFilter cities={null} selectedTopic="food" />)

    expect(screen.queryByRole('combobox', { name: '城市' })).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: '主题' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '重置' })).toBeInTheDocument()
  })

  it('选择城市后写入 URL 查询参数', () => {
    render(<CityTopicFilter cities={CITY_OPTIONS} />)

    openSelect('城市')
    chooseOption('北京')

    expect(pushMock).toHaveBeenCalledWith('/?city=beijing')
  })

  it('选择真源新增城市后写入 URL 查询参数', () => {
    render(<CityTopicFilter cities={CITY_OPTIONS} />)

    openSelect('城市')
    chooseOption('杭州')

    expect(pushMock).toHaveBeenCalledWith('/?city=hangzhou')
  })

  it('选择主题后写入 URL 查询参数', () => {
    render(<CityTopicFilter cities={CITY_OPTIONS} />)

    openSelect('主题')
    chooseOption('美食')

    expect(pushMock).toHaveBeenCalledWith('/?topic=food')
  })

  it('双维度并存并保留其余查询参数', () => {
    setQuery('from=nav&city=beijing')
    render(<CityTopicFilter cities={CITY_OPTIONS} selectedCity="beijing" />)

    openSelect('主题')
    chooseOption('美食')

    expect(pushMock).toHaveBeenCalledWith('/?from=nav&city=beijing&topic=food')
  })

  it('切回「全部」只删除该维度参数', () => {
    setQuery('city=beijing&topic=food')
    render(<CityTopicFilter cities={CITY_OPTIONS} selectedCity="beijing" selectedTopic="food" />)

    openSelect('城市')
    chooseOption('全部')

    expect(pushMock).toHaveBeenCalledWith('/?topic=food')
  })

  it('重置删除两个参数', () => {
    setQuery('city=beijing&topic=food')
    render(<CityTopicFilter cities={CITY_OPTIONS} selectedCity="beijing" selectedTopic="food" />)

    fireEvent.click(screen.getByRole('button', { name: '重置' }))

    expect(pushMock).toHaveBeenCalledWith('/')
  })

  it('无筛选时重置不可用，有筛选时可用', () => {
    const { rerender } = render(<CityTopicFilter cities={CITY_OPTIONS} />)

    expect(screen.getByRole('button', { name: '重置' })).toBeDisabled()

    rerender(<CityTopicFilter cities={CITY_OPTIONS} selectedCity="beijing" />)

    expect(screen.getByRole('button', { name: '重置' })).toBeEnabled()
  })

  it('展示当前选中项的标签，未知值回落「全部」', () => {
    render(
      <CityTopicFilter cities={CITY_OPTIONS} selectedCity="beijing" selectedTopic="atlantis" />,
    )

    expect(screen.getByRole('combobox', { name: '城市' })).toHaveTextContent('北京')
    expect(screen.getByRole('combobox', { name: '主题' })).toHaveTextContent('全部')
  })

  it('选项列表使用 listbox 语义', () => {
    render(<CityTopicFilter cities={CITY_OPTIONS} />)

    openSelect('城市')

    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(6)
  })

  it('根节点为移动端纵向堆叠、md 起横向排列', () => {
    const { container } = render(<CityTopicFilter cities={CITY_OPTIONS} />)
    const root = container.firstElementChild as HTMLElement

    expect(root.className).toContain('flex-col')
    expect(root.className).toContain('md:flex-row')
    expect(root.className).not.toContain('sm:flex-row')
  })
})
