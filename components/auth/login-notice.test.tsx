import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginNotice } from './login-notice'

const { replaceMock, searchParamsRef } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  searchParamsRef: { current: new URLSearchParams() },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: replaceMock, refresh: vi.fn() }),
  useSearchParams: () => searchParamsRef.current,
  usePathname: () => '/',
}))

describe('LoginNotice', () => {
  beforeEach(() => {
    searchParamsRef.current = new URLSearchParams()
  })

  afterEach(() => {
    replaceMock.mockClear()
  })

  it('login=success 时显示提示且文本不含个人信息', async () => {
    searchParamsRef.current = new URLSearchParams('login=success')

    render(<LoginNotice />)

    const notice = screen.getByRole('status')

    expect(notice).toHaveTextContent('登录成功')
    expect(notice.textContent).not.toContain('@')
    expect(notice.textContent?.toLowerCase()).not.toContain('token')

    await waitFor(() => expect(replaceMock).toHaveBeenCalled())
  })

  it('显示提示时用 replace 清理 login，保留其他参数', async () => {
    searchParamsRef.current = new URLSearchParams('city=beijing&login=success')

    render(<LoginNotice />)

    await waitFor(() => expect(replaceMock).toHaveBeenCalled())

    const calls = replaceMock.mock.calls as unknown as Array<[string]>
    const [target] = calls[0] ?? ['']

    expect(target).toBe('/?city=beijing')
    expect(target).not.toContain('login')
  })

  it('login 缺失时不渲染提示也不改地址', async () => {
    render(<LoginNotice />)

    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await Promise.resolve()

    expect(replaceMock).not.toHaveBeenCalled()
  })

  it('login 为 failed 时不渲染提示也不改地址', async () => {
    searchParamsRef.current = new URLSearchParams('login=failed')

    render(<LoginNotice />)

    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await Promise.resolve()

    expect(replaceMock).not.toHaveBeenCalled()
  })
})
