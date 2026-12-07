import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LoginForm } from './login-form'
import { AUTH_REQUEST_TIMEOUT_MS } from '@/lib/auth-form'
import { VERIFY_EMAIL_KEY } from '@/lib/verify-context'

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

function fillForm(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('邮箱'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('密码'), { target: { value: password } })
}

function submit() {
  fireEvent.click(submitButton())
}

function submitButton() {
  return screen.getByRole('button', { name: /登录/ })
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

describe('LoginForm 字段与传输', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    pushMock.mockClear()
    sessionStorage.clear()
  })

  it('提供可访问名称，密码以遮蔽方式呈现且自动填充语义正确', () => {
    render(<LoginForm />)

    const email = screen.getByLabelText('邮箱')
    const password = screen.getByLabelText('密码')

    expect(email).toHaveAttribute('autocomplete', 'username')
    expect(password).toHaveAttribute('type', 'password')
    expect(password).toHaveAttribute('autocomplete', 'current-password')
  })

  it('空值提交时不发请求并就地提示', async () => {
    const fetchMock = stubPendingFetch()
    render(<LoginForm />)

    submit()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(await screen.findByText('请输入邮箱')).toBeInTheDocument()
    expect(screen.getByText('请输入密码')).toBeInTheDocument()
  })

  it('7 位密码不发请求，提示长度不足', async () => {
    const fetchMock = stubPendingFetch()
    render(<LoginForm />)

    fillForm('user@example.com', '1234567')
    submit()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(await screen.findByText('密码至少 8 位')).toBeInTheDocument()
  })

  it('合法提交为 POST + JSON，请求体恰好两个键且邮箱已 trim', async () => {
    const fetchMock = stubPendingFetch()
    render(<LoginForm />)

    fillForm(' user@example.com ', 'password123')
    submit()

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    const [url, init] = calls[0] ?? ['', {}]

    expect(url).toBe('/api/auth/login')
    expect(url).not.toContain('password')
    expect(init.method).toBe('POST')
    expect(init.headers).toMatchObject({ 'content-type': 'application/json' })

    const body = JSON.parse(String(init.body)) as Record<string, unknown>

    expect(Object.keys(body).sort()).toEqual(['email', 'password'])
    expect(body.email).toBe('user@example.com')
  })

  it('请求未返回时按钮禁用，连点三次只发一次请求', async () => {
    const fetchMock = stubPendingFetch()
    render(<LoginForm />)

    fillForm('user@example.com', 'password123')
    submit()
    submit()
    submit()

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(submitButton()).toBeDisabled()
  })
})

describe('LoginForm 失败分支', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    pushMock.mockClear()
    sessionStorage.clear()
  })

  it('401 不跳转、保留输入值并显示响应 message 原文', async () => {
    stubJsonResponse({ code: 40100, message: '邮箱或密码不正确', data: null }, 401)
    render(<LoginForm />)

    fillForm('user@example.com', 'password123')
    submit()

    await waitFor(() => expect(screen.getByText('邮箱或密码不正确')).toBeInTheDocument())
    expect(pushMock).not.toHaveBeenCalled()
    expect(screen.getByLabelText('邮箱')).toHaveValue('user@example.com')
    expect(screen.getByLabelText('密码')).toHaveValue('password123')
    expect(submitButton()).toBeEnabled()
  })

  it('400 的 fields 落到邮箱项并关联 alert，未知字段落表单级', async () => {
    stubJsonResponse(
      {
        code: 40000,
        message: '请求参数有误',
        data: {
          fields: [
            { field: 'email', message: '邮箱已被占用' },
            { field: 'unknown', message: '未知字段错误' },
          ],
        },
      },
      400,
    )
    render(<LoginForm />)

    fillForm('user@example.com', 'password123')
    submit()

    const fieldAlert = await screen.findByText('邮箱已被占用')

    expect(fieldAlert).toHaveAttribute('role', 'alert')
    expect(screen.getByLabelText('邮箱')).toHaveAttribute('aria-describedby', fieldAlert.id)
    expect(screen.getByText(/未知字段错误/)).toBeInTheDocument()
    expect(screen.getByText(/请求参数有误/)).toBeInTheDocument()
    expect(pushMock).not.toHaveBeenCalled()
  })

  it('403 把邮箱交给验证页并跳转 /verify，且不清除任何 cookie', async () => {
    document.cookie = 'probe=keep'
    stubJsonResponse({ code: 40300, message: '请先完成邮箱验证', data: null }, 403)
    render(<LoginForm />)

    fillForm('user@example.com', 'password123')
    submit()

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/verify'))
    expect(sessionStorage.getItem(VERIFY_EMAIL_KEY)).toBe('user@example.com')
    expect(document.cookie).toContain('probe=keep')
  })

  it('423 显示剩余秒数并禁用按钮，归零后恢复且不自动重发', async () => {
    vi.useFakeTimers()

    try {
      const fetchMock = stubJsonResponse(
        { code: 42300, message: '尝试次数过多，请稍后再试', data: { retryAfterSeconds: 900 } },
        423,
      )
      render(<LoginForm />)
      fillForm('user@example.com', 'password123')

      await act(async () => {
        fireEvent.click(submitButton())
      })

      expect(screen.getByText('尝试次数过多，请稍后再试')).toBeInTheDocument()
      expect(screen.getByText(/900 秒后可再次尝试/)).toBeInTheDocument()
      expect(submitButton()).toBeDisabled()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(900_000)
      })

      expect(screen.queryByText(/秒后可再次尝试/)).not.toBeInTheDocument()
      expect(submitButton()).toBeEnabled()
      expect(fetchMock).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('卸载重新挂载后不再显示倒计时', async () => {
    stubJsonResponse(
      { code: 42300, message: '尝试次数过多，请稍后再试', data: { retryAfterSeconds: 60 } },
      423,
    )
    const { unmount } = render(<LoginForm />)

    fillForm('user@example.com', 'password123')
    submit()

    await waitFor(() => expect(screen.getByText(/秒后可再次尝试/)).toBeInTheDocument())

    unmount()
    render(<LoginForm />)

    expect(screen.queryByText(/秒后可再次尝试/)).not.toBeInTheDocument()
  })

  it('未指定 next 时成功跳转 /?login=success', async () => {
    stubJsonResponse({ code: 0, message: '登录成功', data: null })
    render(<LoginForm />)

    fillForm('user@example.com', 'password123')
    submit()

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/?login=success'))
  })

  it('next 为站内路径时原样跳转且不带 login 参数', async () => {
    stubJsonResponse({ code: 0, message: '登录成功', data: null })
    render(<LoginForm nextPath="/assistant" />)

    fillForm('user@example.com', 'password123')
    submit()

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/assistant'))
    expect(pushMock.mock.calls[0]?.[0]).not.toContain('login')
  })

  it('fetch 抛错时显示固定提示、保留输入且不跳转', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed')
      }),
    )
    render(<LoginForm />)

    fillForm('user@example.com', 'password123')
    submit()

    await waitFor(() => expect(screen.getByText('网络异常，请稍后重试')).toBeInTheDocument())
    expect(screen.getByLabelText('邮箱')).toHaveValue('user@example.com')
    expect(submitButton()).toBeEnabled()
    expect(pushMock).not.toHaveBeenCalled()
  })

  it('超时与抛错同样是固定提示', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw Object.assign(new Error('timeout'), { name: 'TimeoutError' })
      }),
    )
    render(<LoginForm />)

    fillForm('user@example.com', 'password123')
    submit()

    await waitFor(() => expect(screen.getByText('网络异常，请稍后重试')).toBeInTheDocument())
    expect(pushMock).not.toHaveBeenCalled()
  })

  it('请求超过客户端超时阈值后给出固定提示并恢复按钮', async () => {
    vi.useFakeTimers()

    try {
      // 真实 fetch 收到 abort 会以 AbortError 失败，桩也照此行为。
      const fetchMock = vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
            })
          }),
      )
      vi.stubGlobal('fetch', fetchMock)
      render(<LoginForm />)
      fillForm('user@example.com', 'password123')

      await act(async () => {
        fireEvent.click(submitButton())
      })

      const init = (fetchMock.mock.calls as unknown as Array<[string, RequestInit]>)[0]?.[1]

      expect(init?.signal).toBeInstanceOf(AbortSignal)
      expect(submitButton()).toBeDisabled()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(AUTH_REQUEST_TIMEOUT_MS)
      })

      expect(screen.getByText('网络异常，请稍后重试')).toBeInTheDocument()
      expect(submitButton()).toBeEnabled()
      expect(pushMock).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('提交后离开页面，迟到的成功响应不再跳转', async () => {
    let resolveFetch: ((value: Response) => void) | undefined
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { unmount } = render(<LoginForm />)

    fillForm('user@example.com', 'password123')
    submit()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    unmount()

    await act(async () => {
      resolveFetch?.({
        ok: true,
        status: 200,
        json: async () => ({ code: 0, message: '登录成功', data: null }),
      } as Response)
    })

    expect(pushMock).not.toHaveBeenCalled()
  })

  it('提交后离开页面，迟到的 403 不再跳转验证页', async () => {
    let resolveFetch: ((value: Response) => void) | undefined
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { unmount } = render(<LoginForm />)

    fillForm('user@example.com', 'password123')
    submit()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    unmount()

    await act(async () => {
      resolveFetch?.({
        ok: false,
        status: 403,
        json: async () => ({ code: 40300, message: '请先完成邮箱验证', data: null }),
      } as Response)
    })

    expect(pushMock).not.toHaveBeenCalled()
  })
})
