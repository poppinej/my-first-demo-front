import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { AccountBar } from '@/components/auth/account-bar'
import { AssistantClient } from '@/components/assistant/assistant-client'
import type { AssistantConversation } from '@/lib/api'
import { getLatestAssistantConversation } from '@/lib/assistant'
import { getCurrentUser } from '@/lib/session'

const ACCESS_COOKIE = 'auth_token'

/**
 * AI 助手页：服务端会话门禁与最近会话恢复。
 *
 * 凭证缺失或 `/api/auth/me` 非 200 时重定向登录页；`redirect()` 依赖抛出
 * `NEXT_REDIRECT`，因此不放进 try/catch。服务端也不调用续期端点：
 * 一次 access 过期不应在渲染期变成写操作。
 *
 * 已登录后读取最近会话；读取失败只降级为可读提示，不重定向，
 * 保证历史接口故障时仍能渲染并发送新消息。
 */
export default async function AssistantPage() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/login?next=%2Fassistant')
  }

  let conversation: AssistantConversation | null = null
  let historyLoadFailed = false
  const token = (await cookies()).get(ACCESS_COOKIE)?.value

  if (!token) {
    historyLoadFailed = true
  } else {
    try {
      conversation = await getLatestAssistantConversation(token)
    } catch {
      historyLoadFailed = true
    }
  }

  return (
    // 视口高度由页面统一持有：让开顶部账户区后，对话区自己只负责占满剩余高度。
    <div className="flex h-dvh flex-col">
      <AccountBar user={user} nextPath="/assistant" />
      <AssistantClient initialConversation={conversation} historyLoadFailed={historyLoadFailed} />
    </div>
  )
}
