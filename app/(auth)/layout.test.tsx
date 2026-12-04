import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import AuthLayout from './layout'

describe('AuthLayout', () => {
  it('提供指向首页的「返回首页」链接', () => {
    render(
      <AuthLayout>
        <p>表单区</p>
      </AuthLayout>,
    )

    const link = screen.getByRole('link', { name: '返回首页' })

    expect(link).toHaveAttribute('href', '/')
  })

  it('渲染子节点', () => {
    render(
      <AuthLayout>
        <p>表单区</p>
      </AuthLayout>,
    )

    expect(screen.getByText('表单区')).toBeInTheDocument()
  })
})
