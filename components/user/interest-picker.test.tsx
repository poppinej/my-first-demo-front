import { fireEvent, render, screen } from '@testing-library/react'
import { useState, type FormEvent } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { InterestPicker } from './interest-picker'

function StatefulPicker({ initial = [] as string[] }: { initial?: string[] }) {
  const [value, setValue] = useState<string[]>(initial)

  return <InterestPicker id="interests" value={value} onChange={setValue} />
}

describe('InterestPicker', () => {
  it('按枚举顺序渲染 6 个中文标签', () => {
    render(<InterestPicker id="interests" value={[]} onChange={() => {}} />)

    const group = screen.getByRole('group', { name: '兴趣标签' })
    const labels = screen.getAllByRole('button').map((button) => button.textContent)

    expect(group).toBeInTheDocument()
    expect(labels).toEqual(['美食', '历史', '自然', '城市漫步', '购物', '夜生活'])
  })

  it('未选中项的 aria-pressed 为 false，点击后翻转并回调存储值', () => {
    const onChange = vi.fn()

    render(<InterestPicker id="interests" value={[]} onChange={onChange} />)

    expect(screen.getByRole('button', { name: '美食', pressed: false })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '美食' }))

    expect(onChange).toHaveBeenCalledWith(['food'])
  })

  it('再次点击已选中项会移除该标签', () => {
    const onChange = vi.fn()

    render(<InterestPicker id="interests" value={['food', 'history']} onChange={onChange} />)

    expect(screen.getByRole('button', { name: '美食', pressed: true })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '美食' }))

    expect(onChange).toHaveBeenCalledWith(['history'])
  })

  it('已选数量以「已选 n / 5」展示', () => {
    render(<InterestPicker id="interests" value={['food', 'history']} onChange={() => {}} />)

    expect(screen.getByText('已选 2 / 5')).toBeInTheDocument()
  })

  it('已选 5 个时未选中项禁用，取消一个后恢复可选', () => {
    render(<StatefulPicker initial={['food', 'history', 'nature', 'city-walk', 'shopping']} />)

    expect(screen.getByRole('button', { name: '夜生活' })).toBeDisabled()
    expect(screen.getByText('已达上限，取消一个后可再选')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '美食' }))

    expect(screen.getByRole('button', { name: '夜生活' })).toBeEnabled()
    expect(screen.getByText('最多选择 5 个')).toBeInTheDocument()
    expect(screen.getByText('已选 4 / 5')).toBeInTheDocument()
  })

  it('胶囊是 type=button，点击不会触发表单提交', () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault())

    render(
      <form onSubmit={onSubmit}>
        <InterestPicker id="interests" value={[]} onChange={() => {}} />
      </form>,
    )

    fireEvent.click(screen.getByRole('button', { name: '美食' }))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('组通过 aria-describedby 关联外部错误文本与计数说明', () => {
    render(
      <InterestPicker
        id="interests"
        value={[]}
        onChange={() => {}}
        describedBy="interests-error"
      />,
    )

    const group = screen.getByRole('group', { name: '兴趣标签' })
    const describedBy = group.getAttribute('aria-describedby') ?? ''

    expect(describedBy).toContain('interests-error')
    expect(describedBy).toContain('interests-hint')
    expect(describedBy).toContain('interests-count')
  })
})
