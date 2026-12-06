import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  AssistantClient,
  MAX_INPUT_HEIGHT,
  MAX_INPUT_LENGTH,
  PLACEHOLDER_REPLY,
} from './assistant-client'

const scrollIntoViewMock = vi.fn()
const fetchMock = vi.fn()

function typeAndSend(text: string) {
  fireEvent.change(screen.getByLabelText('输入消息'), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: '发送' }))
}

describe('AssistantClient', () => {
  beforeEach(() => {
    scrollIntoViewMock.mockClear()
    fetchMock.mockClear()
    Element.prototype.scrollIntoView = scrollIntoViewMock
    vi.stubGlobal('fetch', fetchMock)
  })

  it('渲染标题、消息列表区与底部输入区', () => {
    render(<AssistantClient />)

    expect(screen.getByRole('heading', { name: 'AI 助手' })).toBeInTheDocument()
    const log = screen.getByRole('log', { name: '对话消息' })
    expect(log).toBeEmptyDOMElement()
    expect(log).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByLabelText('输入消息')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发送' })).toBeInTheDocument()
  })

  it('发送消息后追加用户消息与占位应答，清空输入并滚动到最新', () => {
    render(<AssistantClient />)

    typeAndSend('hi')

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(within(log).getByText('hi')).toBeInTheDocument()
    expect(within(log).getByText(PLACEHOLDER_REPLY)).toBeInTheDocument()
    expect(screen.getByLabelText('输入消息')).toHaveValue('')
    expect(scrollIntoViewMock).toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('空白消息不发送，也不产生占位应答', () => {
    render(<AssistantClient />)

    typeAndSend('   ')

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(log).toBeEmptyDOMElement()
    expect(scrollIntoViewMock).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('输入框限制 500 字符且已输入内容可正常发送', () => {
    render(<AssistantClient />)

    const input = screen.getByLabelText('输入消息')
    expect(input).toHaveAttribute('maxLength', String(MAX_INPUT_LENGTH))

    const longText = 'a'.repeat(MAX_INPUT_LENGTH)
    typeAndSend(longText)

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(within(log).getByText(longText)).toBeInTheDocument()
    expect(within(log).getByText(PLACEHOLDER_REPLY)).toBeInTheDocument()
  })

  it('页头提供返回首页链接', () => {
    render(<AssistantClient />)

    expect(screen.getByRole('link', { name: '返回首页' })).toHaveAttribute('href', '/')
  })

  it('布局为列表区自适应滚动、输入区贴底', () => {
    render(<AssistantClient />)

    const log = screen.getByRole('log', { name: '对话消息' })
    const listRegion = log.parentElement as HTMLElement
    expect(listRegion.className).toContain('flex-1')
    expect(listRegion.className).toContain('overflow-y-auto')

    const footer = screen.getByRole('button', { name: '发送' }).closest('footer')
    expect(footer).not.toBeNull()

    const root = footer?.parentElement as HTMLElement
    expect(root.className).toContain('flex-col')
    // 视口高度由页面 wrapper 持有（见 app/assistant/page.tsx），组件只占满剩余高度。
    expect(root.className).toContain('flex-1')
    expect(root.className).toContain('min-h-0')
  })

  it('输入区为多行控件并随内容自动增高，达到上限后停止增高', () => {
    render(<AssistantClient />)

    const input = screen.getByLabelText('输入消息') as HTMLTextAreaElement
    expect(input.tagName).toBe('TEXTAREA')

    Object.defineProperty(input, 'scrollHeight', { configurable: true, value: 96 })
    fireEvent.change(input, { target: { value: '第一行\n第二行\n第三行' } })
    expect(input.style.height).toBe('96px')

    Object.defineProperty(input, 'scrollHeight', { configurable: true, value: 400 })
    fireEvent.change(input, { target: { value: '一\n二\n三\n四\n五\n六\n七' } })
    expect(input.style.height).toBe(`${MAX_INPUT_HEIGHT}px`)
  })

  it('Enter 发送，Shift+Enter 只换行不发送', () => {
    render(<AssistantClient />)

    const input = screen.getByLabelText('输入消息')
    fireEvent.change(input, { target: { value: 'enter 发送' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    const log = screen.getByRole('log', { name: '对话消息' })
    expect(within(log).getByText('enter 发送')).toBeInTheDocument()
    expect(within(log).getByText(PLACEHOLDER_REPLY)).toBeInTheDocument()

    fireEvent.change(input, { target: { value: '不发送' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })

    expect(input).toHaveValue('不发送')
    expect(within(log).getAllByText(PLACEHOLDER_REPLY)).toHaveLength(1)
  })

  it('输入法组合状态下 Enter 不发送', () => {
    render(<AssistantClient />)

    const input = screen.getByLabelText('输入消息')
    fireEvent.change(input, { target: { value: '组合中' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })

    expect(screen.getByRole('log', { name: '对话消息' })).toBeEmptyDOMElement()
  })
})
