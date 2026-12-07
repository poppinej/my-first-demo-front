import type { Schema } from '@/lib/api'

/** 邮箱长度上限（与 RFC 5321 的地址长度上限一致）。 */
export const EMAIL_MAX_LENGTH = 254

/** 密码长度下限。 */
export const PASSWORD_MIN_LENGTH = 8

/** 密码长度上限。 */
export const PASSWORD_MAX_LENGTH = 64

/** 客户端请求超时：超过即中止并归入网络失败，交给用户重试。 */
export const AUTH_REQUEST_TIMEOUT_MS = 10_000

/** 登录与注册共用的凭证输入。字段名取自契约的 `AuthCredentialsRequest`。 */
export type AuthCredentials = Schema<'AuthCredentialsRequest'>

/** 字段级错误：键为输入项名称，值为就地展示的提示。 */
export interface AuthFieldErrors {
  email?: string
  password?: string
}

/** 本地校验结果：`fields` 为空即通过，`value` 是可直接提交的规范化值。 */
export interface CredentialsValidation {
  valid: boolean
  value: AuthCredentials
  fields: AuthFieldErrors
}

/** 只要求「含 @ 与域名部分」，不追求完整 RFC 语法。 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 控制字符（含制表、换行、NUL）：URL 解析会剔除其中一部分，绕过 `//` 判定。 */
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/

/** 仅用于解析 `next` 的占位 origin，判断解析结果是否仍留在站内。 */
const NEXT_PATH_ORIGIN = 'http://next-path.invalid'

/**
 * 白名单之后的兜底：按浏览器的方式解析一次，origin 必须仍是占位 origin。
 *
 * 解析抛错（理论上出现在非法输入上）同样视为站外。
 */
function staysOnSite(next: string): boolean {
  try {
    return new URL(next, NEXT_PATH_ORIGIN).origin === NEXT_PATH_ORIGIN
  } catch {
    return false
  }
}

/**
 * 校验邮箱与密码，并返回去除首尾空白后的邮箱。
 *
 * 大小写保持用户输入：规范化落在后端，前端改写会让用户看到的与提交的不一致。
 */
export function validateCredentials(input: AuthCredentials): CredentialsValidation {
  const email = input.email.trim()
  const fields: AuthFieldErrors = {}

  if (!email) {
    fields.email = '请输入邮箱'
  } else if (email.length > EMAIL_MAX_LENGTH) {
    fields.email = '邮箱过长'
  } else if (!EMAIL_PATTERN.test(email)) {
    fields.email = '邮箱格式不正确'
  }

  if (!input.password) {
    fields.password = '请输入密码'
  } else if (input.password.length < PASSWORD_MIN_LENGTH) {
    fields.password = `密码至少 ${PASSWORD_MIN_LENGTH} 位`
  } else if (input.password.length > PASSWORD_MAX_LENGTH) {
    fields.password = `密码最多 ${PASSWORD_MAX_LENGTH} 位`
  }

  return {
    valid: Object.keys(fields).length === 0,
    value: { email, password: input.password },
    fields,
  }
}

/**
 * 把 `next` 查询参数解析成可跳转的站内路径，不合法一律回落 `/`。
 *
 * 只接受单个前导斜杠的站内路径：`//` 会被浏览器当作协议相对地址，
 * 反斜杠与 `://` 则可能被解析成外站。控制字符同样拒绝：URL 解析器会先
 * 剥掉制表与换行，`/\n/evil.com` 因此等价于 `//evil.com`。
 */
export function resolveNextPath(next?: string | null): string {
  if (!next) {
    return '/'
  }

  if (!next.startsWith('/') || next.startsWith('//')) {
    return '/'
  }

  if (next.includes('\\') || next.includes('://')) {
    return '/'
  }

  if (CONTROL_CHARACTERS.test(next)) {
    return '/'
  }

  return staysOnSite(next) ? next : '/'
}

/** 失败分类：决定页面接下来做什么，与展示哪段文案无关。 */
export type AuthFailureKind =
  'network' | 'invalid' | 'unauthorized' | 'forbidden' | 'locked' | 'unknown'

/** 归一化后的表单失败状态：错误区与倒计时都从这里取。 */
export interface AuthFormFailure {
  kind: AuthFailureKind
  fieldErrors: AuthFieldErrors
  formError: string
  lockRemaining: number
}

/** 无 `code` 的失败（连接失败、超时、响应非 JSON）统一展示这条固定提示。 */
export const NETWORK_FAILURE_MESSAGE = '网络异常，请稍后重试'

interface ErrorLike {
  message?: unknown
  code?: unknown
  data?: unknown
}

/** 只有这两个输入项能接收字段级错误，其余一律落表单级。 */
const FIELD_NAMES = ['email', 'password'] as const

function readPositiveInt(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0
}

/**
 * 把认证失败归一化成可渲染的状态。
 *
 * 文案一律取响应体的 `message`，不按 `code` 拼装；只有字段级错误需要拆到
 * 具体输入项旁，未匹配到输入项的那部分仍回到表单级错误区。
 */
export function normalizeApiFailure(error: unknown): AuthFormFailure {
  const source = (error ?? {}) as ErrorLike
  const code = typeof source.code === 'number' ? source.code : undefined
  const message = typeof source.message === 'string' ? source.message : ''

  if (code === undefined) {
    return {
      kind: 'network',
      fieldErrors: {},
      formError: NETWORK_FAILURE_MESSAGE,
      lockRemaining: 0,
    }
  }

  const data = (source.data ?? {}) as Record<string, unknown>

  if (code === 40000) {
    const fieldErrors: AuthFieldErrors = {}
    const unmapped: string[] = []
    const fields = Array.isArray(data.fields) ? data.fields : []

    for (const item of fields) {
      const entry = (item ?? {}) as Record<string, unknown>
      const field = typeof entry.field === 'string' ? entry.field : ''
      const text = typeof entry.message === 'string' ? entry.message : ''

      if ((FIELD_NAMES as readonly string[]).includes(field)) {
        fieldErrors[field as (typeof FIELD_NAMES)[number]] = text
      } else if (text) {
        unmapped.push(text)
      }
    }

    return {
      kind: 'invalid',
      fieldErrors,
      // 未匹配字段只能追加：规格要求任一失败响应都原样展示顶层 message。
      formError: [message, ...unmapped].filter(Boolean).join('；'),
      lockRemaining: 0,
    }
  }

  if (code === 40100) {
    return { kind: 'unauthorized', fieldErrors: {}, formError: message, lockRemaining: 0 }
  }

  if (code === 40300) {
    return { kind: 'forbidden', fieldErrors: {}, formError: message, lockRemaining: 0 }
  }

  if (code === 42300) {
    return {
      kind: 'locked',
      fieldErrors: {},
      formError: message,
      lockRemaining: readPositiveInt(data.retryAfterSeconds),
    }
  }

  return { kind: 'unknown', fieldErrors: {}, formError: message, lockRemaining: 0 }
}
