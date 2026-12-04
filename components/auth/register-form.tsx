'use client'

import { useRouter } from 'next/navigation'

import { CredentialForm } from './credential-form'

/** 注册成功后统一去验证引导页：不区分邮箱是否已被使用。 */
const VERIFY_PATH = '/verify'

/**
 * 注册表单。
 *
 * 与登录共用同一套字段、校验与失败分流，只有成功后的去向不同；没有「确认密码」项。
 * 服务端返回的 `message` 随查询参数带到验证页，页面原样展示（规格要求文案只来自响应体）。
 */
export function RegisterForm() {
  const router = useRouter()

  return (
    <CredentialForm
      idPrefix="register"
      endpoint="/api/auth/register"
      passwordAutoComplete="new-password"
      submitLabel="注册"
      onSuccess={(message) =>
        router.push(message ? `${VERIFY_PATH}?message=${encodeURIComponent(message)}` : VERIFY_PATH)
      }
    />
  )
}
