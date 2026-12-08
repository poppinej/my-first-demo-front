import { cookies } from 'next/headers'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import PostForm from '@/components/posts/post-form'
import { RetryButton } from '@/components/retry-button'
import { ApiError, getPostDetail, type PostDetail } from '@/lib/api'
import type { PostSnapshot } from '@/lib/post-form'
import { getCurrentUser } from '@/lib/session'

import { retryEditPost } from './actions'

const ACCESS_COOKIE = 'auth_token'

/** 标识只接受十进制数字：其余一律按「不存在」处理，不把校验错误透给用户。 */
const DECIMAL_ID = /^\d+$/

function loginHref(id: string): string {
  return `/login?next=${encodeURIComponent(`/posts/${id}/edit`)}`
}

function toSnapshot(post: PostDetail): PostSnapshot {
  // 契约里 `coverImage` 必填，但后端用 null 表示「没有封面」，与详情页同一口径兜底。
  const cover = (post.coverImage || '').trim()

  return {
    title: post.title,
    content: post.content,
    coverImage: cover ? cover : null,
    tags: post.tags ?? [],
    status: post.status === 'published' ? 'published' : 'draft',
  }
}

export interface EditPostPageProps {
  params: Promise<{ id: string }>
}

/**
 * 编辑页：服务端门禁 + 取数，表单保持客户端。
 *
 * 门禁顺序是先会话后取数：未登录直接跳登录，不浪费一次后端请求。
 * 他人草稿在后端本就是 404，这里再按 `status` 兜一层，保证「他人草稿」与
 * 「标识不存在」呈现完全一致；他人已发布帖则给无权提示与回详情入口。
 */
export default async function EditPostPage({ params }: EditPostPageProps) {
  const { id } = await params

  if (!DECIMAL_ID.test(id)) {
    notFound()
  }

  const user = await getCurrentUser()

  if (!user) {
    redirect(loginHref(id))
  }

  const token = (await cookies()).get(ACCESS_COOKIE)?.value

  let post: PostDetail | null = null
  let errorMessage = ''

  try {
    post = await getPostDetail(id, token)
  } catch (error) {
    if (error instanceof ApiError && error.code === 40400) {
      notFound()
    }

    errorMessage = error instanceof Error ? error.message : '无法连接到后端服务'
  }

  if (!post) {
    return (
      <section
        role="alert"
        className="mx-auto flex w-full max-w-3xl flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-card p-6"
      >
        <h1 className="text-xl font-semibold">这篇攻略暂时打不开</h1>
        <p className="text-sm text-muted-foreground">{errorMessage}</p>
        <RetryButton action={retryEditPost} label="重试" pendingLabel="重试中…" />
      </section>
    )
  }

  if (post.authorId !== user.id) {
    if (post.status !== 'published') {
      notFound()
    }

    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <h1 className="text-xl font-semibold">只有作者可以编辑这篇攻略</h1>
        <p className="text-sm text-muted-foreground">你可以先回到详情页阅读，或自己写一篇。</p>
        <Link
          href={`/posts/${post.id}`}
          className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          回到帖子详情
        </Link>
      </section>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold md:text-3xl">编辑攻略</h1>
        <p className="text-sm text-muted-foreground">
          支持 Markdown。保存后立即生效，撤回为草稿会从公开列表移除。
        </p>
      </header>

      <PostForm postId={post.id} initial={toSnapshot(post)} />
    </div>
  )
}
