'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  AUTH_REQUEST_TIMEOUT_MS,
  normalizeApiFailure,
  validateCredentials,
  type AuthCredentials,
  type AuthFieldErrors,
} from '@/lib/auth-form'
import { rememberVerifyEmail } from '@/lib/verify-context'

/** 403 后邮箱验证引导页。 */
const VERIFY_PATH = '/verify'

export interface CredentialFormProps {
  /** 字段与提示元素的 id 前缀，保证同页多个表单不撞 id。 */
  idPrefix: string
  /** 接收 `{email, password}` 的同源端点。 */
  endpoint: string
  /** 密码项的自动填充语义：登录用 current-password，注册用 new-password。 */
  passwordAutoComplete: 'current-password' | 'new-password'
  /** 提交按钮文案，表单的可访问名称也取它。 */
  submitLabel: string
  /** 成功后的去向；失败分流由本组件统一处理。收到的参数是响应体的 `message` 与规范化后的邮箱。 */
  onSuccess: (message: string, email: string) => void
}

/** 带 `code`/`data` 的失败载体：与 `normalizeApiFailure` 的输入约定一致。 */
interface AuthEnvelope {
  code?: unknown
  message?: unknown
  data?: unknown
}

/**
 * 登录与注册共用的凭证表单。
 *
 * 本地校验 → 一次 JSON 提交 → 按失败类型分流：字段错误就地展示、403 去验证页、
 * 423 本地倒计时、网络类失败统一文案。凭证只进请求体，不进 URL 也不进 cookie。
 */
export function CredentialForm({
  idPrefix,
  endpoint,
  passwordAutoComplete,
  submitLabel,
  onSuccess,
}: CredentialFormProps) {
  const router = useRouter()
  const [credentials, setCredentials] = useState<AuthCredentials>({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [lockRemaining, setLockRemaining] = useState(0)

  const fieldIds = {
    email: `${idPrefix}-email`,
    emailError: `${idPrefix}-email-error`,
    password: `${idPrefix}-password`,
    passwordError: `${idPrefix}-password-error`,
  }

  const locked = lockRemaining > 0

  // 提交中用户可能点「返回首页」离开：迟到的响应不得再更新状态或导航。
  const activeRef = useRef(true)

  useEffect(() => {
    activeRef.current = true

    return () => {
      activeRef.current = false
    }
  }, [])

  // 倒计时只活在组件内：刷新或重新挂载后归零，与规格的「不跨刷新保留」一致。
  // 用 interval + 函数式递减，保证逐秒少一而不会因重渲染反复重置计时器。
  useEffect(() => {
    if (!locked) {
      return
    }

    const timer = setInterval(() => {
      setLockRemaining((prev) => Math.max(0, prev - 1))
    }, 1000)

    return () => clearInterval(timer)
  }, [locked])

  /**
   * 提交一次凭证，返回成功响应的 `message`；非成功响应抛错，错误对象带上响应体的 `code` 与 `data`。
   *
   * 响应体不是 JSON 时同样抛错且不带 `code`，交给 `normalizeApiFailure` 归类为 network。
   * 超时由本函数自己施加：定时器包住整个往返，响应体读到一半卡住也算未返回。
   */
  async function postCredentials(value: AuthCredentials): Promise<string> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), AUTH_REQUEST_TIMEOUT_MS)

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(value),
        signal: controller.signal,
      })

      let payload: AuthEnvelope | null = null

      try {
        payload = (await response.json()) as AuthEnvelope
      } catch {
        payload = null
      }

      if (payload && response.ok && payload.code === 0) {
        return typeof payload.message === 'string' ? payload.message : ''
      }

      throw Object.assign(new Error(typeof payload?.message === 'string' ? payload.message : ''), {
        code: typeof payload?.code === 'number' ? payload.code : undefined,
        data: payload?.data,
      })
    } finally {
      clearTimeout(timeout)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (submitting || locked) {
      return
    }

    const result = validateCredentials(credentials)
    setFieldErrors(result.fields)
    setFormError('')

    if (!result.valid) {
      return
    }

    setSubmitting(true)

    try {
      const message = await postCredentials(result.value)

      if (!activeRef.current) {
        return
      }

      onSuccess(message, result.value.email)
    } catch (error) {
      if (!activeRef.current) {
        return
      }

      const failure = normalizeApiFailure(error)

      setFieldErrors(failure.fieldErrors)
      setFormError(failure.formError)

      if (failure.kind === 'locked' && failure.lockRemaining > 0) {
        setLockRemaining(failure.lockRemaining)
      }

      if (failure.kind === 'forbidden') {
        // 邮箱只交给验证页（sessionStorage），不写地址栏也不写 cookie。
        rememberVerifyEmail(result.value.email)
        router.push(VERIFY_PATH)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      aria-label={submitLabel}
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={fieldIds.email} className="text-sm font-medium">
          邮箱
        </label>
        <Input
          id={fieldIds.email}
          name="email"
          type="email"
          autoComplete="username"
          value={credentials.email}
          onChange={(event) => setCredentials((prev) => ({ ...prev, email: event.target.value }))}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? fieldIds.emailError : undefined}
        />
        {fieldErrors.email ? (
          <p id={fieldIds.emailError} role="alert" className="text-sm text-destructive">
            {fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={fieldIds.password} className="text-sm font-medium">
          密码
        </label>
        <Input
          id={fieldIds.password}
          name="password"
          type="password"
          autoComplete={passwordAutoComplete}
          value={credentials.password}
          onChange={(event) =>
            setCredentials((prev) => ({ ...prev, password: event.target.value }))
          }
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={fieldErrors.password ? fieldIds.passwordError : undefined}
        />
        {fieldErrors.password ? (
          <p id={fieldIds.passwordError} role="alert" className="text-sm text-destructive">
            {fieldErrors.password}
          </p>
        ) : null}
      </div>

      {formError ? (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      ) : null}

      {locked ? (
        <p className="text-sm text-muted-foreground">{lockRemaining} 秒后可再次尝试</p>
      ) : null}

      <Button type="submit" disabled={submitting || locked} aria-busy={submitting}>
        {submitting ? `${submitLabel}中…` : submitLabel}
      </Button>
    </form>
  )
}
