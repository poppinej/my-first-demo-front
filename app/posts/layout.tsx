import Link from 'next/link'
import type { ReactNode } from 'react'

import { AccountBar } from '@/components/auth/account-bar'
import { getCurrentUser } from '@/lib/session'

/**
 * 帖子页面外壳：返回首页入口 + 账户区，`/posts`、`/posts/create` 与编辑页共用。
 *
 * 读取会话会让这些路由变成动态渲染（依赖 cookie），这是登录门禁的前提。
 */
export default async function PostsLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser()

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AccountBar user={user} nextPath="/posts" />

      <div className="mx-auto w-full max-w-6xl px-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          ← 返回首页
        </Link>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  )
}
