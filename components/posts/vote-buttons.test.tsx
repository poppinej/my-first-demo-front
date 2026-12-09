import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import VoteButtons from './vote-buttons'

describe('VoteButtons', () => {
  it('匿名展示真实计数且两个按钮都未选中', () => {
    render(<VoteButtons upCount={3} downCount={1} userVote="" onVote={vi.fn()} />)

    const up = screen.getByRole('button', { name: '赞 3' })
    const down = screen.getByRole('button', { name: '踩 1' })

    expect(up).toHaveAttribute('aria-pressed', 'false')
    expect(down).toHaveAttribute('aria-pressed', 'false')
  })

  it('已投 up 时赞按钮以可访问语义表达选中', () => {
    render(<VoteButtons upCount={4} downCount={1} userVote="up" onVote={vi.fn()} />)

    expect(screen.getByRole('button', { name: '赞 4' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '踩 1' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('已投 down 时踩按钮选中', () => {
    render(<VoteButtons upCount={4} downCount={2} userVote="down" onVote={vi.fn()} />)

    expect(screen.getByRole('button', { name: '踩 2' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('点击两个按钮分别回调对应的票', () => {
    const onVote = vi.fn()
    render(<VoteButtons upCount={3} downCount={1} userVote="" onVote={onVote} />)

    fireEvent.click(screen.getByRole('button', { name: '赞 3' }))
    fireEvent.click(screen.getByRole('button', { name: '踩 1' }))

    expect(onVote).toHaveBeenNthCalledWith(1, 'up')
    expect(onVote).toHaveBeenNthCalledWith(2, 'down')
  })

  it('请求在途时两个按钮都禁用', () => {
    render(<VoteButtons upCount={3} downCount={1} userVote="" pending onVote={vi.fn()} />)

    expect(screen.getByRole('button', { name: '赞 3' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '踩 1' })).toBeDisabled()
  })
})
