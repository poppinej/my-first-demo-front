import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import CoverInput from './cover-input'

interface HarnessProps {
  initial?: string
  onChange?: (value: string) => void
}

function Harness({ initial = '', onChange }: HarnessProps) {
  const [value, setValue] = useState(initial)

  return (
    <CoverInput
      id="coverImage"
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange?.(next)
      }}
    />
  )
}

describe('CoverInput', () => {
  it('非 http 地址就地提示且不渲染预览', () => {
    render(<Harness />)

    fireEvent.change(screen.getByLabelText('封面图地址'), { target: { value: 'cover.jpg' } })

    expect(screen.getByRole('alert')).toHaveTextContent('http')
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('合法地址渲染预览图', () => {
    render(<Harness />)

    fireEvent.change(screen.getByLabelText('封面图地址'), {
      target: { value: 'https://example.com/cover.jpg' },
    })

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('img', { name: '封面预览' })).toHaveAttribute(
      'src',
      'https://example.com/cover.jpg',
    )
  })

  it('预览加载失败时展示兜底占位，地址仍保留', () => {
    render(<Harness />)

    const input = screen.getByLabelText('封面图地址')

    fireEvent.change(input, { target: { value: 'https://example.com/broken.jpg' } })
    fireEvent.error(screen.getByRole('img', { name: '封面预览' }))

    expect(screen.getByText('封面预览加载失败')).toBeInTheDocument()
    expect(input).toHaveValue('https://example.com/broken.jpg')
  })

  it('清空后不渲染预览也不报错', () => {
    const onChange = vi.fn()

    render(<Harness initial="https://example.com/cover.jpg" onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('封面图地址'), { target: { value: '' } })

    expect(onChange).toHaveBeenLastCalledWith('')
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
