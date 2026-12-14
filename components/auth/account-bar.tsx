import Link from 'next/link'

import { LogoutButton } from '@/components/auth/logout-button'
import type { SessionUser } from '@/lib/session'

export interface AccountBarProps {
  user: SessionUser | null
  /** 登录后回跳路径；登录链接与受保护页门禁共用同一编码口径。 */
  nextPath: string
  /** 是否展示指向 `/posts` 的攻略入口；只给首页传，帖子页自身不展示。 */
  showPostsLink?: boolean
}

const LINK_CLASS =
  'rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/** 只取 `@` 之前的本地部分：完整邮箱属于账号隐私，不进可见文本。 */
function localPart(email: string): string {
  const at = email.indexOf('@')

  return at > 0 ? email.slice(0, at) : email
}

/** 昵称优先；昵称为空或只有空白时回退邮箱本地部分。 */
function displayName(user: SessionUser): string {
  const nickname = user.nickname?.trim() ?? ''

  return nickname || localPart(user.email)
}

/**
 * 页面顶部账户区。
 *
 * 服务端组件，只做展示；退出交互由客户端 `LogoutButton` 承担。首页传 `nextPath="/"`，
 * 受保护页传自身路径：退出成功时非首页会跳回 `/`，避免停留在已失去访问权的页面。
 * 展示名优先用昵称，未设置昵称的老账号回退邮箱本地部分。
 */
export function AccountBar({ user, nextPath, showPostsLink = false }: AccountBarProps) {
  return (
    <nav
      aria-label="账户"
      className="mx-auto flex w-full max-w-6xl items-center justify-end gap-3 px-4 pt-4 text-sm"
    >
      {user ? (
        <>
          <span className="text-muted-foreground">{displayName(user)}</span>
          {showPostsLink ? (
            <Link href="/posts" className={LINK_CLASS}>
              攻略
            </Link>
          ) : null}
          <Link href="/me" className={LINK_CLASS}>
            个人资料
          </Link>
          <LogoutButton redirectOnSuccess={nextPath === '/' ? undefined : '/'} />
        </>
      ) : (
        <Link href={`/login?next=${encodeURIComponent(nextPath)}`} className={LINK_CLASS}>
          登录
        </Link>
      )}
    </nav>
  )
}
