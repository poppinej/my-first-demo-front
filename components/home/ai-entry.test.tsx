import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import AiEntry from './ai-entry'

describe('AiEntry', () => {
  it('渲染可访问名称为「AI 助手」的入口链接', () => {
    render(<AiEntry />)

    const link = screen.getByRole('link', { name: 'AI 助手' })
    expect(link).toHaveAttribute('href', '/assistant')
  })

  it('入口固定悬浮在视口右下角且始终位于最上层', () => {
    render(<AiEntry />)

    const link = screen.getByRole('link', { name: 'AI 助手' })
    expect(link).toHaveClass('fixed')
    expect(link.className).toMatch(/\bright-\d/)
    expect(link.className).toMatch(/\bbottom-\d/)
    expect(link).toHaveClass('z-50')
  })

  it('渲染单个装饰性 AI 图标', () => {
    const { container } = render(<AiEntry />)

    expect(container.querySelectorAll('svg')).toHaveLength(1)
  })

  it('支持追加自定义样式类', () => {
    render(<AiEntry className="opacity-90" />)

    expect(screen.getByRole('link', { name: 'AI 助手' })).toHaveClass('opacity-90')
  })
})
