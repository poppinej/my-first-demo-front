import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VerifiedNotice } from './verified-notice'

const { replaceMock, searchParamsRef } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  searchParamsRef: { current: new URLSearchParams() },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: replaceMock, refresh: vi.fn() }),
  useSearchParams: () => searchParamsRef.current,
  usePathname: () => '/login',
}))

describe('VerifiedNotice', () => {
  beforeEach(() => {
    searchParamsRef.current = new URLSearchParams()
  })

  afterEach(() => {
    replaceMock.mockClear()
  })

  it('verified=1 时显示提示且文本不含邮箱与验证码', async () => {
    searchParamsRef.current = new URLSearchParams('verified=1')

    render(<VerifiedNotice />)

    const notice = screen.getByRole('status')

    expect(notice).toHaveTextContent(/验证成功/)
    expect(notice.textContent).not.toContain('@')
    expect(notice.textContent).not.toMatch(/\d{6}/)

    await waitFor(() => expect(replaceMock).toHaveBeenCalled())
  })

  it('显示提示时用 replace 清理 verified，保留其他参数', async () => {
    searchParamsRef.current = new URLSearchParams('verified=1&next=%2Fassistant')

    render(<VerifiedNotice />)

    await waitFor(() => expect(replaceMock).toHaveBeenCalled())

    const calls = replaceMock.mock.calls as unknown as Array<[string, { scroll?: boolean }?]>
    const [target, options] = calls[0] ?? ['']

    expect(target).toBe('/login?next=%2Fassistant')
    expect(target).not.toContain('verified')
    expect(options).toEqual({ scroll: false })
  })

  it('verified=0 时不渲染提示也不改地址', async () => {
    searchParamsRef.current = new URLSearchParams('verified=0')

    render(<VerifiedNotice />)

    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await Promise.resolve()

    expect(replaceMock).not.toHaveBeenCalled()
  })

  it('没有 verified 参数时不渲染提示也不改地址', async () => {
    render(<VerifiedNotice />)

    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await Promise.resolve()

    expect(replaceMock).not.toHaveBeenCalled()
  })
})
