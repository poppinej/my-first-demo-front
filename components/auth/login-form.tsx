'use client'

import { useRouter } from 'next/navigation'

import { CredentialForm } from './credential-form'
import { resolveNextPath } from '@/lib/auth-form'

/** 回到首页时附带的一次性提示参数。 */
const HOME_SUCCESS_TARGET = '/?login=success'

/** 登录表单的属性：`nextPath` 是登录成功后要去的位置，来自 URL 上的 `next`。 */
export interface LoginFormProps {
  nextPath?: string | null
}

/**
 * 登录表单。
 *
 * 字段、校验与失败分流全部复用 `CredentialForm`，本组件只决定成功后的去向。
 */
export function LoginForm({ nextPath }: LoginFormProps) {
  const router = useRouter()

  return (
    <CredentialForm
      idPrefix="login"
      endpoint="/api/auth/login"
      passwordAutoComplete="current-password"
      submitLabel="登录"
      onSuccess={() => {
        const target = resolveNextPath(nextPath)
        router.push(target === '/' ? HOME_SUCCESS_TARGET : target)
      }}
    />
  )
}
