import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import AuthLayout from '../layout'
import VerifyPage from './page'

/** 与真实路由一致：页面总是挂在 `(auth)` 布局里渲染。 */
function renderVerifyPage() {
  return render(
    <AuthLayout>
      <VerifyPage />
    </AuthLayout>,
  )
}

describe('VerifyPage', () => {
  it('说明下一步动作并提供返回首页链接', () => {
    renderVerifyPage()

    expect(screen.getByRole('heading', { name: /验证/ })).toBeInTheDocument()
    expect(screen.getByText(/验证邮件已发送/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回首页' })).toHaveAttribute('href', '/')
  })

  it('不提供输入框与重新发送按钮', () => {
    renderVerifyPage()

    expect(document.querySelectorAll('input')).toHaveLength(0)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByText(/重新发送/)).not.toBeInTheDocument()
  })

  it('不暴露邮箱与账号状态', () => {
    renderVerifyPage()

    const text = document.body.textContent ?? ''

    expect(text).not.toContain('@')
    expect(text).not.toMatch(/locked|deleted|email_unverified/)
  })
})
