'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { sessionFetch } from '@/lib/session-client'

/** 退出失败的固定提示：不暴露后端状态码与异常细节。 */
export const LOGOUT_FAILED_MESSAGE = '退出失败，请稍后再试'

export interface LogoutButtonProps {
  /** 成功后跳转的受保护页路径；缺省留在原页并以未登录态重新渲染。 */
  redirectOnSuccess?: string
}

/**
 * 退出按钮。
 *
 * 只发请求，不写 `document.cookie`：HttpOnly cookie 前端读不到，自行删除既无效
 * 又会绕过 refresh 撤销。失败时保持已登录展示并给出固定提示。
 */
export function LogoutButton({ redirectOnSuccess }: LogoutButtonProps) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function handleLogout() {
    setPending(true)
    setFailed(false)

    try {
      // 登出属于写操作：失败不得续期，否则一次 401 会变成多余的身份链轮换。
      const response = await sessionFetch('/api/auth/logout', {
        method: 'POST',
        refreshOn401: false,
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      if (redirectOnSuccess) {
        router.replace(redirectOnSuccess)
      } else {
        router.refresh()
      }
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={handleLogout} disabled={pending}>
        {pending ? '退出中…' : '退出'}
      </Button>
      {failed && (
        <p role="alert" className="text-xs text-destructive">
          {LOGOUT_FAILED_MESSAGE}
        </p>
      )}
    </div>
  )
}
