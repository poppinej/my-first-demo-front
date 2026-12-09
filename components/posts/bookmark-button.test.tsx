import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import BookmarkButton from './bookmark-button'

describe('BookmarkButton', () => {
  it('未收藏时使用「收藏」作为可访问名称且不处于选中态', () => {
    render(<BookmarkButton collected={false} count={2} onToggle={vi.fn()} />)

    const button = screen.getByRole('button', { name: '收藏' })

    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(button).toHaveTextContent('2')
  })

  it('已收藏时可访问名称变为「取消收藏」且处于选中态', () => {
    render(<BookmarkButton collected count={3} onToggle={vi.fn()} />)

    const button = screen.getByRole('button', { name: '取消收藏' })

    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button).toHaveTextContent('3')
  })

  it('点击只回调一次，不自行改状态', () => {
    const onToggle = vi.fn()
    render(<BookmarkButton collected={false} count={2} onToggle={onToggle} />)

    fireEvent.click(screen.getByRole('button', { name: '收藏' }))

    expect(onToggle).toHaveBeenCalledTimes(1)
  })

  it('请求在途时禁用', () => {
    render(<BookmarkButton collected={false} count={2} pending onToggle={vi.fn()} />)

    expect(screen.getByRole('button', { name: '收藏' })).toBeDisabled()
  })
})
