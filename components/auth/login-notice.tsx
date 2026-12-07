'use client'

import { useOneTimeQueryFlag } from '@/lib/one-time-query'

/** 一次性提示文案：只说明结果，不带邮箱、token 等任何凭证信息。 */
export const LOGIN_NOTICE_TEXT = '登录成功'

/**
 * 登录成功的一次性提示。
 *
 * 登录成功后跳回首页时携带 `?login=success`；本组件渲染提示，并把参数从地址栏
 * 抹掉，所以刷新后提示不再出现。
 */
export function LoginNotice() {
  const visible = useOneTimeQueryFlag('login', 'success')

  if (!visible) {
    return null
  }

  return (
    <p
      role="status"
      className="rounded-lg border border-border bg-muted px-4 py-2 text-sm text-foreground"
    >
      {LOGIN_NOTICE_TEXT}
    </p>
  )
}
