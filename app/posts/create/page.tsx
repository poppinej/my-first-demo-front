import { redirect } from 'next/navigation'

import PostForm from '@/components/posts/post-form'
import { getCurrentUser } from '@/lib/session'

/** 登录后回跳地址：与表单失败时的「重新登录」入口共用同一编码口径。 */
const LOGIN_REDIRECT = '/login?next=%2Fposts%2Fcreate'

/**
 * 发布页：服务端会话门禁 + 客户端表单。
 *
 * `redirect()` 依赖抛出的 `NEXT_REDIRECT`，因此不放进 try/catch；
 * 未验证账号在 `getCurrentUser()` 里等价于未登录（D12）。
 */
export default async function CreatePostPage() {
  const user = await getCurrentUser()

  if (!user) {
    redirect(LOGIN_REDIRECT)
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold md:text-3xl">写攻略</h1>
        <p className="text-sm text-muted-foreground">
          支持 Markdown。可以先存草稿，稍后在详情页继续编辑或发布。
        </p>
      </header>

      <PostForm />
    </div>
  )
}
