import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import RegisterPage from './page'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))

describe('RegisterPage', () => {
  it('渲染页面标题与注册表单，且没有确认密码项', () => {
    render(<RegisterPage />)

    expect(screen.getByRole('heading', { name: '注册' })).toBeInTheDocument()
    expect(screen.getByRole('form', { name: '注册' })).toBeInTheDocument()

    const password = screen.getByLabelText('密码')

    expect(password).toHaveAttribute('type', 'password')
    expect(password).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByLabelText('邮箱')).toHaveAttribute('autocomplete', 'username')
    expect(screen.queryByLabelText(/确认/)).not.toBeInTheDocument()
  })
})
