import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import TagInput from './tag-input'

interface HarnessProps {
  initial?: string[]
  onChange?: (tags: string[]) => void
}

function Harness({ initial = [], onChange }: HarnessProps) {
  const [tags, setTags] = useState(initial)

  return (
    <TagInput
      id="tags"
      value={tags}
      onChange={(next) => {
        setTags(next)
        onChange?.(next)
      }}
    />
  )
}

function typeTag(value: string, key = 'Enter') {
  const input = screen.getByLabelText('标签')

  fireEvent.change(input, { target: { value } })
  fireEvent.keyDown(input, { key })

  return input
}

describe('TagInput', () => {
  it('回车生成标签并清空输入框', () => {
    render(<Harness />)

    const input = typeTag('food')

    expect(screen.getByRole('button', { name: '移除标签 food' })).toBeInTheDocument()
    expect(input).toHaveValue('')
  })

  it('逗号同样触发生成', () => {
    render(<Harness />)

    typeTag('city-walk,')

    expect(screen.getByRole('button', { name: '移除标签 city-walk' })).toBeInTheDocument()
  })

  it('重复标签不重复加入，保留首次顺序', () => {
    const onChange = vi.fn()

    render(<Harness onChange={onChange} />)

    typeTag('food')
    typeTag('city-walk')
    typeTag('food')

    expect(onChange).toHaveBeenLastCalledWith(['food', 'city-walk'])
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('大写、空格与下划线被拒绝并就地提示格式要求', () => {
    const onChange = vi.fn()

    render(<Harness onChange={onChange} />)

    typeTag('Food')

    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('小写')

    typeTag('has space')

    expect(screen.getByRole('alert')).toHaveTextContent('小写')
  })

  it('已有 8 项时拒绝新增并提示上限', () => {
    const onChange = vi.fn()
    const eight = Array.from({ length: 8 }, (_, index) => `tag-${index}`)

    render(<Harness initial={eight} onChange={onChange} />)

    typeTag('new-tag')

    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('最多 8 个')
  })

  it('可以移除已有标签', () => {
    const onChange = vi.fn()

    render(<Harness initial={['food', 'city-walk']} onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: '移除标签 food' }))

    expect(onChange).toHaveBeenCalledWith(['city-walk'])
  })
})
