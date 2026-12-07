import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { VerifyForm } from './verify-form'
import { RESEND_COOLDOWN_SECONDS } from '@/lib/verification'
import { rememberVerifyEmail } from '@/lib/verify-context'

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), refresh: vi.fn() }),
}))

/** 永不 resolve 的 fetch：用于观察「请求进行中」的界面状态。 */
function stubPendingFetch() {
  const fetchMock = vi.fn(() => new Promise<Response>(() => {}))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** 返回固定 JSON 响应的 fetch 桩。 */
function stubJsonResponse(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock as unknown as ReturnType<typeof vi.fn>
}

function codeInput() {
  return screen.getByLabelText('验证码')
}

function submitButton() {
  return screen.getByRole('button', { name: '验证' })
}

function resendButton() {
  return screen.getByRole('button', { name: '重新发送验证码' })
}

function fillAndSubmit(code: string) {
  fireEvent.change(codeInput(), { target: { value: code } })
  fireEvent.click(submitButton())
}

describe('VerifyForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    pushMock.mockClear()
    sessionStorage.clear()
  })

  it('有邮箱上下文时自动带上该邮箱，成功后跳 /login?verified=1', async () => {
    rememberVerifyEmail('user@example.com')
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: null })
    render(<VerifyForm />)

    // 上下文邮箱不渲染成可见输入项，也不出现在页面文本里。
    expect(screen.queryByLabelText('邮箱')).not.toBeInTheDocument()
    expect(document.body.textContent ?? '').not.toContain('@')

    fillAndSubmit('123456')

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/login?verified=1'))

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]

    expect(url).toBe('/api/auth/verify/confirm')
    expect(JSON.parse(String(init.body))).toEqual({
      email: 'user@example.com',
      code: '123456',
    })
  })

  it('没有上下文时渲染邮箱输入项，并按 trim 后的值提交', async () => {
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: null })
    render(<VerifyForm />)

    fireEvent.change(screen.getByLabelText('邮箱'), {
      target: { value: '  someone@example.com ' },
    })
    fillAndSubmit('123456')

    await waitFor(() => expect(pushMock).toHaveBeenCalled())

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]

    expect(JSON.parse(String(init.body))).toEqual({
      email: 'someone@example.com',
      code: '123456',
    })
  })

  it('失败时原样展示响应 message 并保留输入', async () => {
    rememberVerifyEmail('user@example.com')
    stubJsonResponse({ code: 40000, message: '验证码不正确或已过期', data: null }, 400)
    render(<VerifyForm />)

    fillAndSubmit('123456')

    await waitFor(() => expect(screen.getByText('验证码不正确或已过期')).toBeInTheDocument())
    expect(codeInput()).toHaveValue('123456')
    expect(pushMock).not.toHaveBeenCalled()
    expect(submitButton()).toBeEnabled()
  })

  it('本地校验不通过时不发请求', async () => {
    rememberVerifyEmail('user@example.com')
    const fetchMock = stubPendingFetch()
    render(<VerifyForm />)

    fillAndSubmit('123')

    expect(fetchMock).not.toHaveBeenCalled()
    expect(await screen.findByText('验证码需为 6 位数字')).toBeInTheDocument()
  })

  it('请求未返回时按钮禁用，连点三次只发一次请求', async () => {
    rememberVerifyEmail('user@example.com')
    const fetchMock = stubPendingFetch()
    render(<VerifyForm />)

    fireEvent.change(codeInput(), { target: { value: '123456' } })
    fireEvent.click(submitButton())
    fireEvent.click(submitButton())
    fireEvent.click(submitButton())

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(submitButton()).toBeDisabled()
  })

  it('网络失败显示固定提示且不跳转', async () => {
    rememberVerifyEmail('user@example.com')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed')
      }),
    )
    render(<VerifyForm />)

    fillAndSubmit('123456')

    await waitFor(() => expect(screen.getByText('网络异常，请稍后重试')).toBeInTheDocument())
    expect(pushMock).not.toHaveBeenCalled()
  })

  it('重发前本地校验邮箱格式，不合法时不发请求', () => {
    const fetchMock = stubPendingFetch()
    render(<VerifyForm />)

    fireEvent.change(screen.getByLabelText('邮箱'), { target: { value: 'invalid' } })
    fireEvent.click(resendButton())

    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByText('邮箱格式不正确')).toBeInTheDocument()
  })

  it('重发成功后 60 秒内禁用，归零后恢复且不自动重发', async () => {
    vi.useFakeTimers()

    try {
      rememberVerifyEmail('user@example.com')
      const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: null })
      render(<VerifyForm />)

      await act(async () => {
        fireEvent.click(resendButton())
      })

      expect(resendButton()).toBeDisabled()
      expect(screen.getByText(`${RESEND_COOLDOWN_SECONDS} 秒后可重新发送`)).toBeInTheDocument()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(RESEND_COOLDOWN_SECONDS * 1000)
      })

      expect(screen.queryByText(/秒后可重新发送/)).not.toBeInTheDocument()
      expect(resendButton()).toBeEnabled()
      expect(fetchMock).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
