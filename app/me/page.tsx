import Link from 'next/link'
import { redirect } from 'next/navigation'

import { AccountBar } from '@/components/auth/account-bar'
import { RetryButton } from '@/components/retry-button'
import { ProfileForm } from '@/components/user/profile-form'
import { getProfileView } from '@/lib/profile'
import { getCurrentUser } from '@/lib/session'

import { retryMeProfile } from './actions'

/** 会话失效（取数层已把 401 / 403 / 423 折叠为未登录）统一去登录页，登录后回到本页。 */
const LOGIN_HREF = '/login?next=%2Fme'

/** 派生名：`用户` + 标识末 6 位；不足 6 位原样取，与后端 `DisplayName` 同口径。 */
function derivedName(id: string): string {
  return `用户${id.slice(-6)}`
}

/**
 * 个人资料页：服务端门禁 + 取数，表单保持客户端。
 *
 * 门禁顺序是先资料后会话：`getProfileView()` 已区分「未登录」与「后端故障」，
 * 未登录直接跳登录页，不白跑一次 `/api/auth/me`；后端故障则渲染错误态与重试入口，
 * 不把可恢复的故障伪装成「没登录」。
 */
export default async function MePage() {
  const view = await getProfileView()

  if (view.state === 'unauthorized') {
    redirect(LOGIN_HREF)
  }

  const user = await getCurrentUser()

  return (
    <>
      <AccountBar user={user} nextPath="/me" />

      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
        <Link
          href="/"
          className="self-start rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          ← 返回首页
        </Link>

        {view.state === 'unavailable' ? (
          <section
            role="alert"
            className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-card p-6"
          >
            <h1 className="text-xl font-semibold">个人资料暂时打不开</h1>
            <p className="text-sm text-muted-foreground">{view.message}</p>
            <RetryButton action={retryMeProfile} label="重试" pendingLabel="重试中…" />
          </section>
        ) : (
          <div className="flex flex-col gap-6">
            <header className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold md:text-3xl">个人资料</h1>
              <p className="text-sm text-muted-foreground">编辑你的个人资料与兴趣标签。</p>
            </header>

            <ProfileForm
              initial={{
                nickname: view.profile.nickname ?? '',
                avatarUrl: view.profile.avatarUrl ?? '',
                bio: view.profile.bio ?? '',
                interests: view.profile.interests,
              }}
              fallbackName={derivedName(view.profile.id)}
            />
          </div>
        )}
      </main>
    </>
  )
}
