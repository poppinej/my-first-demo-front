'use client'

import { useOneTimeQueryFlag } from '@/lib/one-time-query'

/** 一次性提示文案：只说明结果，不带邮箱与验证码。 */
export const VERIFIED_NOTICE_TEXT = '邮箱验证成功，请登录'

/**
 * 邮箱验证成功的一次性提示。
 *
 * 验证成功后跳转 `/login?verified=1`；本组件渲染提示，并把参数从地址栏抹掉，
 * 所以刷新后提示不再出现。
 */
export function VerifiedNotice() {
  const visible = useOneTimeQueryFlag('verified', '1')

  if (!visible) {
    return null
  }

  return (
    <p
      role="status"
      className="rounded-lg border border-border bg-muted px-4 py-2 text-sm text-foreground"
    >
      {VERIFIED_NOTICE_TEXT}
    </p>
  )
}
