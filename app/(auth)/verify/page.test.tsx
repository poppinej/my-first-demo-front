import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import AuthLayout from '../layout'
import VerifyPage from './page'

/** 与真实路由一致：页面总是挂在 `(auth)` 布局里渲染。 */
type SearchParams = Record<string, string | string[] | undefined>

async function renderVerifyPage(searchParams: SearchParams = {}) {
  const ui = await VerifyPage({ searchParams: Promise.resolve(searchParams) })

  return render(<AuthLayout>{ui}</AuthLayout>)
}

describe('VerifyPage', () => {
  it('说明下一步动作并提供返回首页链接', async () => {
    await renderVerifyPage()

    expect(screen.getByRole('heading', { name: /验证/ })).toBeInTheDocument()
    expect(screen.getByText(/验证邮件已发送/)).toBeInTheDocument()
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

  it('不提供输入框与重新发送按钮', async () => {
    await renderVerifyPage()

    expect(document.querySelectorAll('input')).toHaveLength(0)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByText(/重新发送/)).not.toBeInTheDocument()
  })

  it('不暴露邮箱与账号状态', async () => {
    await renderVerifyPage()

    const text = document.body.textContent ?? ''

    expect(text).not.toContain('@')
    expect(text).not.toMatch(/locked|deleted|email_unverified/)
  })
})
