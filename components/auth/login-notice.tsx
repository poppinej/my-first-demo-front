'use client'

import { useEffect, useState } from 'react'

import { useOneTimeQueryFlag } from '@/lib/one-time-query'

/** 一次性提示文案：只说明结果，不带邮箱、token 等任何凭证信息。 */
export const LOGIN_NOTICE_TEXT = '登录成功'

/** 提示自出现起的存续时长：到点后从页面移除，地址栏与刷新行为不受影响。 */
export const LOGIN_NOTICE_DURATION_MS = 3000

/**
 * 登录成功的一次性提示。
 *
 * 登录成功后跳回首页时携带 `?login=success`；本组件渲染提示，并把参数从地址栏
 * 抹掉，所以刷新后提示不再出现。提示本身 3 秒后自动消失，避免在首页久留。
 */
export function LoginNotice() {
  const flagVisible = useOneTimeQueryFlag('login', 'success')
  const [visible, setVisible] = useState(flagVisible)

  useEffect(() => {
    if (!flagVisible) {
      return
    }

    const timer = setTimeout(() => setVisible(false), LOGIN_NOTICE_DURATION_MS)

    return () => clearTimeout(timer)
  }, [flagVisible])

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
