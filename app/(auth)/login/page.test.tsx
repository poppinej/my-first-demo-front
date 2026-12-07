import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LoginPage from './page'

const { pushMock, replaceMock, searchParamsRef } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  replaceMock: vi.fn(),
  searchParamsRef: { current: new URLSearchParams() },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock, refresh: vi.fn() }),
  useSearchParams: () => searchParamsRef.current,
  usePathname: () => '/login',
}))

describe('LoginPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    pushMock.mockClear()
    replaceMock.mockClear()
    searchParamsRef.current = new URLSearchParams()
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

  it('verified=1 时显示验证成功提示并清理地址，表单正常渲染', async () => {
    searchParamsRef.current = new URLSearchParams('verified=1')

    render(await LoginPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole('status')).toHaveTextContent(/验证成功/)
    expect(screen.getByRole('form', { name: '登录' })).toBeInTheDocument()

    await waitFor(() => expect(replaceMock).toHaveBeenCalled())

    const calls = replaceMock.mock.calls as unknown as Array<[string]>

    expect(calls[0]?.[0]).not.toContain('verified')
  })

  it('verified=0 时不显示提示，表单正常渲染', async () => {
    searchParamsRef.current = new URLSearchParams('verified=0')

    render(await LoginPage({ searchParams: Promise.resolve({}) }))

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByRole('form', { name: '登录' })).toBeInTheDocument()
    expect(replaceMock).not.toHaveBeenCalled()
  })
})
