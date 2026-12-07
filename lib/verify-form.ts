import { EMAIL_MAX_LENGTH } from '@/lib/auth-form'
import { CODE_LENGTH } from '@/lib/verification'

/** 验证码表单的输入。 */
export interface VerificationInput {
  email: string
  code: string
}

/** 字段级错误：键为输入项名称，值为就地展示的提示。 */
export interface VerificationFieldErrors {
  email?: string
  code?: string
}

/** 本地校验结果：`fields` 为空即通过，`value` 是可直接提交的规范化值。 */
export interface VerificationValidation {
  valid: boolean
  value: VerificationInput
  fields: VerificationFieldErrors
}

/** 与登录/注册页保持同一口径：只要求「含 @ 与域名部分」。 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const CODE_PATTERN = new RegExp(`^\\d{${CODE_LENGTH}}$`)

/**
 * 校验邮箱与验证码，返回去除首尾空白后的值。
 *
 * 本地只拦「必然失败」的输入：位数非 6 或邮箱明显不合法时不发请求。其余失败
 * （码错误、过期、已作废）一律交给后端，页面原样展示响应里的 `message`。
 */
export function validateVerificationInput(input: VerificationInput): VerificationValidation {
  const email = input.email.trim()
  const code = input.code.trim()
  const fields: VerificationFieldErrors = {}

  if (!email) {
    fields.email = '请输入邮箱'
  } else if (email.length > EMAIL_MAX_LENGTH) {
    fields.email = '邮箱过长'
  } else if (!EMAIL_PATTERN.test(email)) {
    fields.email = '邮箱格式不正确'
  }

  if (!code) {
    fields.code = '请输入验证码'
  } else if (!CODE_PATTERN.test(code)) {
    fields.code = `验证码需为 ${CODE_LENGTH} 位数字`
  }

  return {
    valid: Object.keys(fields).length === 0,
    value: { email, code },
    fields,
  }
}
