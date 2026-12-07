'use client'

import { useRouter } from 'next/navigation'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AUTH_REQUEST_TIMEOUT_MS, normalizeApiFailure } from '@/lib/auth-form'
import { CODE_LENGTH, RESEND_COOLDOWN_SECONDS } from '@/lib/verification'
import { takeVerifyEmail } from '@/lib/verify-context'
import { validateVerificationInput, type VerificationFieldErrors } from '@/lib/verify-form'

/** 验证成功后的登录页：`verified=1` 驱动一次性提示。 */
const LOGIN_VERIFIED_PATH = '/login?verified=1'

const CONFIRM_ENDPOINT = '/api/auth/verify/confirm'
const RESEND_ENDPOINT = '/api/auth/verify/resend'

/** 带 `code`/`data` 的失败载体：与 `normalizeApiFailure` 的输入约定一致。 */
interface AuthEnvelope {
  code?: unknown
  message?: unknown
  data?: unknown
}

/** 上下文不订阅外部变化：只需要在首次读取时消费一次。 */
function subscribeToNothing(): () => void {
  return () => {}
}

/**
 * 读取注册/登录交接的邮箱上下文。
 *
 * 用 `useSyncExternalStore` 而不是挂载 effect：服务端快照固定为 `null`，首次水合
 * 与 SSR 一致，之后才读取并缓存 sessionStorage，避免水合不一致与 effect 级联渲染。
 * 读取即清除，且只读一次。
 */
function useVerifyContextEmail(): string | null {
  const cached = useRef<{ value: string | null } | null>(null)

  const getSnapshot = useCallback(() => {
    if (cached.current === null) {
      cached.current = { value: takeVerifyEmail() }
    }

    return cached.current.value
  }, [])

  const getServerSnapshot = useCallback(() => null, [])

  return useSyncExternalStore(subscribeToNothing, getSnapshot, getServerSnapshot)
}

/**
 * 验证码表单。
 *
 * 邮箱优先取注册/未验证登录交接的上下文（sessionStorage，读取即清除），此时不渲染
 * 邮箱输入项；没有上下文才退化为手填。验证码只进请求体，成功跳登录页，失败原样
 * 展示响应 `message`。重发成功后本地进入冷却，归零不自动重发。
 */
export function VerifyForm() {
  const router = useRouter()
  const contextEmail = useVerifyContextEmail()
  const [typedEmail, setTypedEmail] = useState('')
  const [code, setCode] = useState('')
  const [fieldErrors, setFieldErrors] = useState<VerificationFieldErrors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  /** 有上下文时隐藏邮箱输入项，提交与重发一律使用上下文里的邮箱。 */
  const email = contextEmail ?? typedEmail
  const emailKnown = contextEmail !== null

  const coolingDown = cooldown > 0

  // 提交或重发中用户可能离开：迟到的响应不得再更新状态或导航。
  const activeRef = useRef(true)

  useEffect(() => {
    activeRef.current = true

    return () => {
      activeRef.current = false
    }
  }, [])

  // 冷却只活在组件内：刷新或重新挂载后归零，与规格的「不跨刷新保留」一致。
  // interval 依赖布尔值而非秒数，逐秒递减不会因重渲染反复重置计时器。
  useEffect(() => {
    if (!coolingDown) {
      return
    }

    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1))
    }, 1000)

    return () => clearInterval(timer)
  }, [coolingDown])

  /**
   * 提交一次 JSON，成功返回；非成功响应抛错，错误对象带上响应体的 `code` 与 `data`。
   *
   * 响应体不是 JSON 时同样抛错且不带 `code`，交给 `normalizeApiFailure` 归入网络失败。
   */
  async function postJson(endpoint: string, body: unknown): Promise<void> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), AUTH_REQUEST_TIMEOUT_MS)

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      })

      let payload: AuthEnvelope | null = null

      try {
        payload = (await response.json()) as AuthEnvelope
      } catch {
        payload = null
      }

      if (payload && response.ok && payload.code === 0) {
        return
      }

      throw Object.assign(new Error(typeof payload?.message === 'string' ? payload.message : ''), {
        code: typeof payload?.code === 'number' ? payload.code : undefined,
        data: payload?.data,
      })
    } finally {
      clearTimeout(timeout)
    }
  }

  /** 把失败归一化成可渲染状态：字段错误留下，其余文案原样展示。 */
  function showFailure(error: unknown) {
    const failure = normalizeApiFailure(error)
    const nextErrors: VerificationFieldErrors = {}

    if (failure.fieldErrors.email) {
      nextErrors.email = failure.fieldErrors.email
    }

    setFieldErrors(nextErrors)
    setFormError(failure.formError)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (submitting) {
      return
    }

    const result = validateVerificationInput({ email, code })
    setFieldErrors(result.fields)
    setFormError('')

    if (!result.valid) {
      return
    }

    setSubmitting(true)

    try {
      await postJson(CONFIRM_ENDPOINT, result.value)

      if (!activeRef.current) {
        return
      }

      router.push(LOGIN_VERIFIED_PATH)
    } catch (error) {
      if (activeRef.current) {
        showFailure(error)
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResend() {
    if (resending || coolingDown) {
      return
    }

    // 与提交共用同一套邮箱校验：本地就能判定的非法邮箱不发请求，也不进入倒计时。
    const result = validateVerificationInput({ email, code })

    if (result.fields.email) {
      setFieldErrors({ email: result.fields.email })
      return
    }

    setFieldErrors({})
    setFormError('')
    setResending(true)

    try {
      await postJson(RESEND_ENDPOINT, { email: result.value.email })

      if (!activeRef.current) {
        return
      }

      setCooldown(RESEND_COOLDOWN_SECONDS)
    } catch (error) {
      if (activeRef.current) {
        showFailure(error)
      }
    } finally {
      setResending(false)
    }
  }

  const fieldIds = {
    email: 'verify-email',
    emailError: 'verify-email-error',
    code: 'verify-code',
    codeError: 'verify-code-error',
  }

  return (
    <form aria-label="验证" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {emailKnown ? null : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={fieldIds.email} className="text-sm font-medium">
            邮箱
          </label>
          <Input
            id={fieldIds.email}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setTypedEmail(event.target.value)}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? fieldIds.emailError : undefined}
          />
          {fieldErrors.email ? (
            <p id={fieldIds.emailError} role="alert" className="text-sm text-destructive">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={fieldIds.code} className="text-sm font-medium">
          验证码
        </label>
        <Input
          id={fieldIds.code}
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={CODE_LENGTH}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          aria-invalid={fieldErrors.code ? true : undefined}
          aria-describedby={fieldErrors.code ? fieldIds.codeError : undefined}
        />
        {fieldErrors.code ? (
          <p id={fieldIds.codeError} role="alert" className="text-sm text-destructive">
            {fieldErrors.code}
          </p>
        ) : null}
      </div>

      {formError ? (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      ) : null}

      <Button type="submit" disabled={submitting} aria-busy={submitting}>
        验证
      </Button>

      <Button
        type="button"
        variant="outline"
        onClick={handleResend}
        disabled={resending || coolingDown}
        aria-busy={resending}
      >
        重新发送验证码
      </Button>

      {coolingDown ? (
        <p className="text-sm text-muted-foreground">{cooldown} 秒后可重新发送</p>
      ) : null}
    </form>
  )
}
