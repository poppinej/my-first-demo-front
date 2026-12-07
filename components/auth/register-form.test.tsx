import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RegisterForm } from './register-form'
import { VERIFY_EMAIL_KEY } from '@/lib/verify-context'

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), refresh: vi.fn() }),
}))

function stubJsonResponse(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock as unknown as ReturnType<typeof vi.fn>
}

function fillAndSubmit(email: string) {
  fireEvent.change(screen.getByLabelText('邮箱'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'password123' } })
  fireEvent.click(screen.getByRole('button', { name: /注册/ }))
}

describe('RegisterForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    pushMock.mockClear()
    sessionStorage.clear()
  })

  it('只有邮箱与密码两个输入项，没有确认密码', () => {
    render(<RegisterForm />)

    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(screen.getByLabelText('邮箱')).toBeInTheDocument()
    expect(screen.getByLabelText('密码')).toBeInTheDocument()
    expect(screen.queryByLabelText(/确认/)).not.toBeInTheDocument()
  })

  it('密码项遮蔽且使用 new-password 自动填充语义', () => {
    render(<RegisterForm />)

    const password = screen.getByLabelText('密码')

    expect(password).toHaveAttribute('type', 'password')
    expect(password).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByLabelText('邮箱')).toHaveAttribute('autocomplete', 'username')
  })

  it('合法提交为 POST + JSON，请求体恰好两个键', async () => {
    const fetchMock = stubJsonResponse({ code: 0, message: '注册成功', data: null })
    render(<RegisterForm />)

    fillAndSubmit('new@example.com')

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    const [url, init] = calls[0] ?? ['', {}]

    expect(url).toBe('/api/auth/register')
    expect(init.method).toBe('POST')
    expect(init.headers).toMatchObject({ 'content-type': 'application/json' })
    expect(Object.keys(JSON.parse(String(init.body)) as object).sort()).toEqual([
      'email',
      'password',
    ])
  })

  it('注册成功后把邮箱交给验证页并带上响应 message', async () => {
    stubJsonResponse({ code: 0, message: '请查收验证邮件', data: null })
    render(<RegisterForm />)

    fillAndSubmit('new@example.com')

    await waitFor(() => expect(sessionStorage.getItem(VERIFY_EMAIL_KEY)).toBe('new@example.com'))
    expect(pushMock).toHaveBeenCalledWith(`/verify?message=${encodeURIComponent('请查收验证邮件')}`)
  })

  it('已注册邮箱与全新邮箱呈现的文本完全一致，且不含可推断措辞', async () => {
    stubJsonResponse({ code: 0, message: '注册成功', data: null })

    const first = render(<RegisterForm />)
    fillAndSubmit('new@example.com')
    await waitFor(() => expect(pushMock).toHaveBeenCalled())
    const firstText = document.body.textContent
    first.unmount()

    pushMock.mockClear()

    render(<RegisterForm />)
    fillAndSubmit('taken@example.com')
    await waitFor(() => expect(pushMock).toHaveBeenCalled())
    const secondText = document.body.textContent

    expect(secondText).toBe(firstText)
    expect(secondText).not.toMatch(/已注册|已被使用|邮箱存在/)
    expect(document.body.innerHTML).not.toMatch(/已注册|已被使用|邮箱存在/)
  })
})
