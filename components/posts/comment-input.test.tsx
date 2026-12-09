import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import CommentInput from './comment-input'

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => {}

  return {
    promise: new Promise<T>((done) => {
      resolve = done
    }),
    resolve: (value) => resolve(value),
  }
}

function type(value: string) {
  fireEvent.change(screen.getByRole('textbox'), { target: { value } })
}

describe('CommentInput', () => {
  const onSubmit = vi.fn<(content: string) => Promise<string | null>>()

  beforeEach(() => {
    onSubmit.mockReset()
    onSubmit.mockResolvedValue(null)
  })

  it('空白正文就地提示且不回调', () => {
    render(<CommentInput onSubmit={onSubmit} />)

    type('   ')
    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    expect(screen.getByRole('alert')).toHaveTextContent('正文不能为空')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('超过 2000 字符提示上限且不回调', () => {
    render(<CommentInput onSubmit={onSubmit} />)

    type('字'.repeat(2001))
    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    expect(screen.getByRole('alert')).toHaveTextContent('正文不能超过 2000 字符')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('换行原样进入回调，成功后清空输入', async () => {
    render(<CommentInput onSubmit={onSubmit} />)

    type('第一行\n第二行')
    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('第一行\n第二行'))
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue(''))
  })

  it('提交中按钮禁用且只回调一次', () => {
    const pending = deferred<string | null>()
    onSubmit.mockReturnValue(pending.promise)

    render(<CommentInput onSubmit={onSubmit} />)

    type('一条评论')
    const button = screen.getByRole('button', { name: '发布' })
    fireEvent.click(button)
    fireEvent.click(button)

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(button).toBeDisabled()
  })

  it('失败后展示响应 message 且输入内容仍在', async () => {
    onSubmit.mockResolvedValue('发表失败，请稍后再试')

    render(<CommentInput onSubmit={onSubmit} />)

    type('一条评论')
    fireEvent.click(screen.getByRole('button', { name: '发布' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('发表失败'))
    expect(screen.getByRole('textbox')).toHaveValue('一条评论')
  })
})
