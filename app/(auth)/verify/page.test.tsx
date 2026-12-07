import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AuthLayout from '../layout'
import VerifyPage from './page'

// 页面挂载了客户端表单，它依赖 App Router；单元测试里用最小桩代替真实路由器。
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))

/** 与真实路由一致：页面总是挂在 `(auth)` 布局里渲染。 */
type SearchParams = Record<string, string | string[] | undefined>

async function renderVerifyPage(searchParams: SearchParams = {}) {
  const ui = await VerifyPage({ searchParams: Promise.resolve(searchParams) })

  return render(<AuthLayout>{ui}</AuthLayout>)
}

describe('VerifyPage', () => {
  afterEach(() => {
    sessionStorage.clear()
  })

  it('展示验证步骤、验证码输入、提交、重新发送与返回首页', async () => {
    await renderVerifyPage()

    expect(screen.getByRole('heading', { name: /验证/ })).toBeInTheDocument()
    expect(screen.getByRole('list')).toBeInTheDocument()
    expect(screen.getByLabelText('验证码')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '验证' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '重新发送验证码' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回首页' })).toHaveAttribute('href', '/')
  })

  it('携带 message 时原样展示服务端文案', async () => {
    await renderVerifyPage({ message: '请查收验证邮件' })

    expect(screen.getByRole('status')).toHaveTextContent('请查收验证邮件')
  })

  it('message 为数组时取首项', async () => {
    await renderVerifyPage({ message: ['先看这条', '忽略这条'] })

    expect(screen.getByRole('status')).toHaveTextContent('先看这条')
  })

  it('没有 message 时不渲染状态区', async () => {
    await renderVerifyPage()

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('缺少来源上下文时渲染空的邮箱输入项', async () => {
    await renderVerifyPage()

    expect(screen.getByLabelText('邮箱')).toHaveValue('')
  })

  it('不暴露邮箱与账号状态', async () => {
    await renderVerifyPage()

    const text = document.body.textContent ?? ''
    const location = `${window.location.pathname}${window.location.search}`

    expect(text).not.toContain('@')
    expect(text).not.toMatch(/locked|deleted|email_unverified/)
    expect(location).not.toContain('@')
    expect(location).not.toMatch(/locked|deleted|email_unverified/)
  })
})
