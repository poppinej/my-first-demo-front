import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Hero from './hero'

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}))

function submitSearch(keyword: string) {
  fireEvent.change(screen.getByLabelText('搜索关键词'), { target: { value: keyword } })
  fireEvent.submit(screen.getByRole('form', { name: '站内搜索' }))
}

describe('Hero', () => {
  beforeEach(() => {
    pushMock.mockReset()
  })

  it('渲染标语、副标题、搜索框与背景图', () => {
    render(<Hero />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Explore China the Local Way' }),
    ).toBeInTheDocument()
    expect(screen.getByText('One home for the best of China travel')).toBeInTheDocument()
    expect(screen.getByLabelText('搜索关键词')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '搜索' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'WanderChina 品牌主视觉背景' })).toBeInTheDocument()
  })

  it('首屏渲染品牌 wordmark 且位于标语之前', () => {
    render(<Hero />)

    const wordmark = screen.getByText('WanderChina')
    const heading = screen.getByRole('heading', { level: 1, name: 'Explore China the Local Way' })

    expect(wordmark).toBeInTheDocument()
    expect(
      wordmark.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(wordmark.className).toContain('whitespace-nowrap')
  })

  it('提交关键词跳转 /search?q=', () => {
    render(<Hero />)

    submitSearch('Chengdu')

    expect(pushMock).toHaveBeenCalledWith('/search?q=Chengdu')
  })

  it('特殊字符与中文关键词做完整 URL 编码', () => {
    render(<Hero />)

    submitSearch("Chengdu & Xi'an")
    expect(pushMock).toHaveBeenCalledWith(`/search?q=${encodeURIComponent("Chengdu & Xi'an")}`)

    pushMock.mockReset()
    submitSearch('北京 & 上海')
    expect(pushMock).toHaveBeenCalledWith(`/search?q=${encodeURIComponent('北京 & 上海')}`)
  })

  it('空白关键词提交不跳转', () => {
    render(<Hero />)

    submitSearch('')
    submitSearch('   ')

    expect(pushMock).not.toHaveBeenCalled()
  })

  it('输入长度限制为 100 字符', () => {
    render(<Hero />)

    expect(screen.getByLabelText('搜索关键词')).toHaveAttribute('maxlength', '100')
  })

  it('背景图加载失败时移除图片但文案仍可读', () => {
    render(<Hero />)

    const image = screen.getByRole('img', { name: 'WanderChina 品牌主视觉背景' })
    fireEvent.error(image)

    expect(screen.queryByRole('img', { name: 'WanderChina 品牌主视觉背景' })).toBeNull()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Explore China the Local Way' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '搜索' })).toBeInTheDocument()
  })

  it('响应式类名与首屏加载优先级', () => {
    const { container } = render(<Hero />)
    const root = container.firstElementChild as HTMLElement

    expect(root.className).toContain('min-h-[420px]')
    expect(root.className).toContain('md:min-h-[520px]')

    const form = screen.getByRole('form', { name: '站内搜索' })
    expect(form.className).toContain('md:max-w-md')

    const image = screen.getByRole('img', { name: 'WanderChina 品牌主视觉背景' })
    expect(image.className).toContain('object-cover')
    expect(image.getAttribute('fetchpriority')).toBe('high')
  })
})
