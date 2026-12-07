'use client'

import { useRouter } from 'next/navigation'

import { rememberVerifyEmail } from '@/lib/verify-context'
import { CredentialForm } from './credential-form'

/** 注册成功后统一去验证引导页：不区分邮箱是否已被使用。 */
const VERIFY_PATH = '/verify'

/**
 * 注册表单。
 *
 * 与登录共用同一套字段、校验与失败分流，只有成功后的去向不同；没有「确认密码」项。
 * 邮箱先交给验证页（sessionStorage，不写地址栏），服务端 `message` 再随查询参数
 * 带到验证页，页面原样展示（规格要求文案只来自响应体）。
 */
export function RegisterForm() {
  const router = useRouter()

  return (
    <CredentialForm
      idPrefix="register"
      endpoint="/api/auth/register"
      passwordAutoComplete="new-password"
      submitLabel="注册"
      onSuccess={(message, email) => {
        rememberVerifyEmail(email)
        router.push(message ? `${VERIFY_PATH}?message=${encodeURIComponent(message)}` : VERIFY_PATH)
      }}
    />
  )
}
