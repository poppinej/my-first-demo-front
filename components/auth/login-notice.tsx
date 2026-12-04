'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

/** 一次性提示文案：只说明结果，不带邮箱、token 等任何凭证信息。 */
export const LOGIN_NOTICE_TEXT = '登录成功'

/** 触发提示的查询参数与取值。 */
const NOTICE_PARAM = 'login'
const NOTICE_VALUE = 'success'

/**
 * 登录成功的一次性提示。
 *
 * 登录成功后跳回首页时携带 `?login=success`；本组件渲染提示，并用 `replace` 把它
 * 从地址栏抹掉，所以刷新后提示不再出现。
 */
export function LoginNotice() {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()

  // 是否显示只看挂载时的参数：清理地址栏后组件不该跟着消失，否则用户看不到提示。
  const [initial] = useState(() => {
    const query = searchParams.toString()

    return { query, visible: new URLSearchParams(query).get(NOTICE_PARAM) === NOTICE_VALUE }
  })

  const { visible } = initial

  useEffect(() => {
    if (!visible) {
      return
    }

    const params = new URLSearchParams(initial.query)
    params.delete(NOTICE_PARAM)
    const query = params.toString()

    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [visible, initial, pathname, router])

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
