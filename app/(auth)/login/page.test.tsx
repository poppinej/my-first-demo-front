import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LoginPage from './page'

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), refresh: vi.fn() }),
}))

describe('LoginPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    pushMock.mockClear()
  })

  it('渲染页面标题与登录表单', async () => {
    render(await LoginPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole('heading', { name: '登录' })).toBeInTheDocument()
    expect(screen.getByRole('form', { name: '登录' })).toBeInTheDocument()
    expect(screen.getByLabelText('邮箱')).toBeInTheDocument()
    expect(screen.getByLabelText('密码')).toBeInTheDocument()
  })

  it('把 next 交给表单，登录成功后按该路径跳转', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ code: 0, message: '登录成功', data: null }),
      })),
    )

    render(await LoginPage({ searchParams: Promise.resolve({ next: '/assistant' }) }))

    fireEvent.change(screen.getByLabelText('邮箱'), { target: { value: 'user@example.com' } })
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: /登录/ }))

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/assistant'))
  })
})
