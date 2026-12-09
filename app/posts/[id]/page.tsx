import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'

import CommentSection from '@/components/posts/comment-section'
import PostActions from '@/components/posts/post-actions'
import PostDetailView from '@/components/posts/post-detail-view'
import PostInteractions from '@/components/posts/post-interactions'
import { RetryButton } from '@/components/retry-button'
import {
  ApiError,
  getComments,
  getInteractions,
  getPostDetail,
  type CommentPage,
  type PostDetail,
} from '@/lib/api'
import { getCurrentUser } from '@/lib/session'

import { retryPostDetail } from './actions'

const ACCESS_COOKIE = 'auth_token'

/** 标识只接受十进制数字：其余一律按「不存在」处理，不把校验错误透给用户。 */
const DECIMAL_ID = /^\d+$/

/** 区域级取数结果：失败只影响所在区域，不拖垮正文。 */
type Settled<T> = { data: T; error: null } | { data: null; error: string }

async function settle<T>(load: () => Promise<T>): Promise<Settled<T>> {
  try {
    return { data: await load(), error: null }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : '无法连接到后端服务',
    }
  }
}

export interface PostDetailPageProps {
  params: Promise<{ id: string }>
}

/**
 * 详情页：公开可读，服务端直连后端取数。
 *
 * 草稿只对作者可见，因此把访问凭证显式转发；后端对他人草稿返回 404，
 * 与标识不存在同形呈现。后端不可达是另一回事，渲染错误态而不是「不存在」。
 */
export default async function PostDetailPage({ params }: PostDetailPageProps) {
  const { id } = await params

  if (!DECIMAL_ID.test(id)) {
    notFound()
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
        className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-card p-6"
      >
        <h1 className="text-xl font-semibold">这篇攻略暂时打不开</h1>
        <p className="text-sm text-muted-foreground">{errorMessage}</p>
        <RetryButton action={retryPostDetail} label="重试" pendingLabel="重试中…" />
      </section>
    )
  }

  const user = await getCurrentUser()
  const isAuthor = user !== null && user.id === post.authorId

  if (post.status !== 'published') {
    return (
      <PostDetailView
        post={post}
        isAuthor={isAuthor}
        actions={isAuthor ? <PostActions postId={post.id} /> : undefined}
        className="mx-auto w-full max-w-3xl"
      />
    )
  }

  // 互动快照与评论第一页互不依赖，并行取；任一失败只降级所在区域。
  const [interactions, comments] = await Promise.all([
    settle(() => getInteractions(post.id, token)),
    settle<CommentPage>(() => getComments(post.id, token, 1)),
  ])

  const footer = (
    <>
      {interactions.data ? (
        <PostInteractions
          postId={post.id}
          initial={interactions.data}
          isAuthenticated={user !== null}
        />
      ) : (
        <section
          role="alert"
          aria-label="互动"
          className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-card p-4"
        >
          <p className="text-sm text-muted-foreground">{interactions.error}</p>
          <RetryButton action={retryPostDetail} label="重试" pendingLabel="重试中…" />
        </section>
      )}

      <CommentSection
        postId={post.id}
        initialPage={comments.data}
        initialError={comments.error}
        currentUserId={user?.id}
        isAuthenticated={user !== null}
      />
    </>
  )

  return (
    <PostDetailView
      post={post}
      isAuthor={isAuthor}
      actions={isAuthor ? <PostActions postId={post.id} /> : undefined}
      footer={footer}
      className="mx-auto w-full max-w-3xl"
    />
  )
}
