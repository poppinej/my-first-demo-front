import type { Metadata } from 'next'
import { Suspense } from 'react'

import { LoginForm } from '@/components/auth/login-form'
import { VerifiedNotice } from '@/components/auth/verified-notice'

export const metadata: Metadata = {
  title: '登录',
}

export interface LoginPageProps {
  /** App Router 的查询参数；`next` 是登录成功后要回去的位置。 */
  searchParams: Promise<{ next?: string | string[] }>
}

/**
 * `/login` 页面：只负责取 `next` 参数与摆放标题，交互全部交给 `LoginForm`。
 *
 * 不做登录态判断：已登录用户直接打开本页仍看到表单，跳转由使用方决定。
 */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams
  const next = Array.isArray(params.next) ? params.next[0] : params.next

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">登录</h1>
        <p className="mt-1 text-sm text-muted-foreground">使用邮箱与密码登录</p>
      </div>

      <Suspense fallback={null}>
        <VerifiedNotice />
      </Suspense>

      <LoginForm nextPath={next} />
    </section>
  )
}
