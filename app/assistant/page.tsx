import { redirect } from 'next/navigation'

import { AccountBar } from '@/components/auth/account-bar'
import { AssistantClient } from '@/components/assistant/assistant-client'
import { getCurrentUser } from '@/lib/session'

/**
 * AI 助手页：服务端会话门禁。
 *
 * 凭证缺失或 `/api/auth/me` 非 200 时重定向登录页；`redirect()` 依赖抛出
 * `NEXT_REDIRECT`，因此不放进 try/catch。服务端也不调用续期端点：
 * 一次 access 过期不应在渲染期变成写操作。
 */
export default async function AssistantPage() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/login?next=%2Fassistant')
  }

  return (
    // 视口高度由页面统一持有：让开顶部账户区后，对话区自己只负责占满剩余高度。
    <div className="flex h-dvh flex-col">
      <AccountBar user={user} nextPath="/assistant" />
      <AssistantClient />
    </div>
  )
}
