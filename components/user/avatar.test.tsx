import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Avatar } from './avatar'

describe('Avatar', () => {
  it('有 src 时渲染图片，默认 alt 取用户名', () => {
    render(<Avatar src="https://cdn.example.com/a.png" name="山野旅人" />)

    expect(screen.getByRole('img', { name: '山野旅人 的头像' })).toHaveAttribute(
      'src',
      'https://cdn.example.com/a.png',
    )
  })

  it('显式 alt 优先于默认值', () => {
    render(<Avatar src="https://cdn.example.com/a.png" name="山野旅人" alt="头像预览" />)

    expect(screen.getByRole('img', { name: '头像预览' })).toBeInTheDocument()
  })

  it('没有 src 时渲染首字符占位，不发图片请求', () => {
    const { container } = render(<Avatar src={null} name="山野旅人" />)

    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByRole('img', { name: '头像预览' })).toHaveTextContent('山')
  })

  it('src 为空白字符串时同样走首字符占位', () => {
    const { container } = render(<Avatar src="   " name="山野旅人" />)

    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByRole('img', { name: '头像预览' })).toHaveTextContent('山')
  })

  it('name 为空时首字符回退为「用」', () => {
    render(<Avatar name="" />)

    expect(screen.getByRole('img', { name: '头像预览' })).toHaveTextContent('用')
  })

  it('图片加载失败时切回首字符占位，标签标明未加载', () => {
    render(<Avatar src="https://cdn.example.com/broken.png" name="山野旅人" />)

    fireEvent.error(screen.getByRole('img', { name: '山野旅人 的头像' }))

    const placeholder = screen.getByRole('img', { name: '头像预览（图片未加载）' })

    expect(placeholder).toHaveTextContent('山')
    expect(screen.queryByRole('img', { name: '山野旅人 的头像' })).toBeNull()
  })

  it('地址换成新值后重新尝试加载图片', () => {
    const { rerender } = render(<Avatar src="https://cdn.example.com/broken.png" name="山野" />)

    fireEvent.error(screen.getByRole('img', { name: '山野 的头像' }))
    expect(screen.getByRole('img', { name: '头像预览（图片未加载）' })).toBeInTheDocument()

    rerender(<Avatar src="https://cdn.example.com/fixed.png" name="山野" />)

    expect(screen.getByRole('img', { name: '山野 的头像' })).toHaveAttribute(
      'src',
      'https://cdn.example.com/fixed.png',
    )
  })
})
