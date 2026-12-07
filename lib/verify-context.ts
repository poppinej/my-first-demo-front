/**
 * 注册/未验证登录到验证页的邮箱交接。
 *
 * 用 sessionStorage 而不是 query 或 cookie：规格要求邮箱不出现在地址栏，cookie 会
 * 随请求自动携带扩大暴露面。读取即清除，刷新后不会残留；存储不可用（无痕、隐私
 * 模式）时页面退化为手填邮箱。
 */

export const VERIFY_EMAIL_KEY = 'wanderchina.verify.email'

export function rememberVerifyEmail(email: string): void {
  if (!email || typeof window === 'undefined') {
    return
  }

  try {
    window.sessionStorage.setItem(VERIFY_EMAIL_KEY, email)
  } catch {
    // 存储被禁用时静默降级：验证页仍可手填邮箱。
  }
}

/** 读取并立即删除；没有上下文时返回 `null`。 */
export function takeVerifyEmail(): string | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const email = window.sessionStorage.getItem(VERIFY_EMAIL_KEY)
    window.sessionStorage.removeItem(VERIFY_EMAIL_KEY)
    return email
  } catch {
    return null
  }
}
