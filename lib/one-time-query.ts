'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

/**
 * 读取一次性查询标志，并把它从地址栏移除。
 *
 * 是否显示只看挂载时的参数：清理地址栏后组件不该跟着消失，否则用户看不到提示。
 * 清理用 `replace`，不新增历史记录；未命中时既不渲染也不改地址。刷新后参数已被
 * 移除，因此提示不会重复出现。
 */
export function useOneTimeQueryFlag(param: string, value: string): boolean {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()

  const [initial] = useState(() => {
    const query = searchParams.toString()

    return { query, visible: new URLSearchParams(query).get(param) === value }
  })

  useEffect(() => {
    if (!initial.visible) {
      return
    }

    const params = new URLSearchParams(initial.query)
    params.delete(param)
    const query = params.toString()

    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [initial, param, pathname, router])

  return initial.visible
}
