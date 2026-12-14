'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'

import type { Comment, CommentPage } from '@/lib/api'
import {
  createComment,
  deleteComment,
  fetchComments,
  readEnvelope,
} from '@/lib/interactions-client'

import CommentInput from './comment-input'
import CommentList from './comment-list'
import type { CommentItemData } from './comment-item'

export interface CommentSectionProps {
  postId: string
  /** 服务端首屏取到的第一页；取数失败时为 `null` */
  initialPage: CommentPage | null
  /** 首屏取数失败时的可读文案 */
  initialError?: string | null
  currentUserId?: string
  isAuthenticated: boolean
}

const NETWORK_MESSAGE = '网络异常，请稍后再试'
const EXPIRED_MESSAGE = '登录已过期，请重新登录'
const LOAD_ERROR_MESSAGE = '评论加载失败，请稍后再试'

const ACTION_CLASS =
  'rounded-md border border-border px-3 py-1.5 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

function normalize(comment: Comment): CommentItemData {
  return { ...comment, replies: comment.replies ?? [] }
}
/** 追加下一页：已展示的条目保持原对象（含本地占位），同 id 不重复插入。 */
function mergeById(current: CommentItemData[], incoming: Comment[]): CommentItemData[] {
  const merged = [...current]
  const seen = new Set(current.map((item) => item.id))

  for (const item of incoming) {
    if (!item.id || seen.has(item.id)) {
      continue
    }

    seen.add(item.id)
    merged.push(normalize(item))
  }

  return merged
}

/** 删除成功后的本地收口：无回复的条目移除；有回复的转占位，回复保留。 */
function applyDeleted(items: CommentItemData[], commentId: string): CommentItemData[] {
  return items.flatMap((item) => {
    const replies = item.replies ?? []

    if (item.id === commentId) {
      return replies.length > 0
        ? [
            {
              ...item,
              deleted: true,
              authorId: null,
              authorName: null,
              content: null,
              pending: false,
            },
          ]
        : []
    }

    if (replies.some((reply) => reply.id === commentId)) {
      return [{ ...item, replies: replies.filter((reply) => reply.id !== commentId) }]
    }

    return [item]
  })
}

function failureMessage(
  body: { code?: number; message?: string } | null,
  fallback: string,
): string {
  if (body?.code === 40100) {
    return EXPIRED_MESSAGE
  }

  return body?.message?.trim() || fallback
}

/**
 * 评论区容器：持有评论列表与分页状态。
 *
 * 首屏数据由服务端注入；发表走乐观插入（占位「发布中…」），成功以服务端条目替换、失败移除；
 * 回复与删除在成功后更新本地列表；「加载更多」经同源 GET 代理取下一页并按 id 去重。
 */
export default function CommentSection({
  postId,
  initialPage,
  initialError = null,
  currentUserId,
  isAuthenticated,
}: CommentSectionProps) {
  const [items, setItems] = useState<CommentItemData[]>(() =>
    (initialPage?.items ?? []).map(normalize),
  )
  const [pageNumber, setPageNumber] = useState(initialPage?.page ?? 0)
  const [total, setTotal] = useState(initialPage?.total ?? 0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(
    initialPage ? null : initialError || LOAD_ERROR_MESSAGE,
  )
  const loading = useRef(false)
  const pendingSeq = useRef(0)

  const loginHref = `/login?next=${encodeURIComponent(`/posts/${postId}`)}`
  const hasMore = total > items.length

  async function loadMore() {
    if (loading.current) {
      return
    }

    loading.current = true
    setLoadingMore(true)
    setLoadError(null)

    try {
      const response = await fetchComments(postId, pageNumber + 1)
      const body = await readEnvelope<CommentPage>(response)

      if (!body || body.code !== 0 || !body.data) {
        setLoadError(failureMessage(body, LOAD_ERROR_MESSAGE))
        return
      }

      setItems((current) => mergeById(current, body.data?.items ?? []))
      setPageNumber(body.data.page ?? pageNumber + 1)
      setTotal(body.data.total ?? total)
    } catch {
      setLoadError(NETWORK_MESSAGE)
    } finally {
      loading.current = false
      setLoadingMore(false)
    }
  }

  async function handleCreate(content: string): Promise<string | null> {
    const placeholderId = `pending-${pendingSeq.current + 1}`

    pendingSeq.current += 1
    setItems((current) => [
      {
        id: placeholderId,
        parentCommentId: null,
        authorId: currentUserId ?? null,
        authorName: '我',
        authorAvatar: null,
        content,
        createdAt: '',
        deleted: false,
        replyCount: 0,
        pending: true,
        replies: [],
      },
      ...current,
    ])

    try {
      const response = await createComment(postId, { content })
      const body = await readEnvelope<Comment>(response)

      if (!body || body.code !== 0 || !body.data) {
        setItems((current) => current.filter((item) => item.id !== placeholderId))
        return failureMessage(body, '发表失败，请稍后再试')
      }

      const created = normalize(body.data)

      setItems((current) => [created, ...current.filter((item) => item.id !== placeholderId)])
      setTotal((value) => value + 1)

      return null
    } catch {
      setItems((current) => current.filter((item) => item.id !== placeholderId))
      return NETWORK_MESSAGE
    }
  }

  async function handleReply(parentId: string, content: string): Promise<string | null> {
    try {
      const response = await createComment(postId, { content, parentCommentId: parentId })
      const body = await readEnvelope<Comment>(response)

      if (!body || body.code !== 0 || !body.data) {
        return failureMessage(body, '发表回复失败，请稍后再试')
      }

      const reply = normalize(body.data)

      setItems((current) =>
        current.map((item) =>
          item.id === parentId ? { ...item, replies: [...(item.replies ?? []), reply] } : item,
        ),
      )

      return null
    } catch {
      return NETWORK_MESSAGE
    }
  }

  async function handleDelete(commentId: string): Promise<string | null> {
    try {
      const response = await deleteComment(commentId)
      const body = await readEnvelope<null>(response)

      if (!body || body.code !== 0) {
        return failureMessage(body, '删除失败，请稍后再试')
      }

      const target = items.find((item) => item.id === commentId)
      const removedRoot = Boolean(target) && (target?.replies ?? []).length === 0

      setItems((current) => applyDeleted(current, commentId))

      if (removedRoot) {
        setTotal((value) => Math.max(0, value - 1))
      }

      return null
    } catch {
      return NETWORK_MESSAGE
    }
  }

  return (
    <section aria-label="评论" className="space-y-4">
      <h2 className="text-lg font-semibold text-foreground">评论</h2>

      {items.length === 0 && loadError ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">
            {loadError}
          </p>
          <button type="button" className={ACTION_CLASS} onClick={() => void loadMore()}>
            重试
          </button>
        </div>
      ) : (
        <CommentList
          items={items}
          hasMore={hasMore}
          loadingMore={loadingMore}
          error={loadError}
          onLoadMore={() => void loadMore()}
          currentUserId={currentUserId}
          loginHref={loginHref}
          onSubmitReply={handleReply}
          onDelete={handleDelete}
        />
      )}

      {isAuthenticated ? (
        <CommentInput placeholder="写下你的评论…" submitLabel="发布" onSubmit={handleCreate} />
      ) : (
        <p className="text-sm text-muted-foreground">
          登录后参与评论{' '}
          <Link
            href={loginHref}
            className="rounded-sm underline underline-offset-2 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            去登录
          </Link>
        </p>
      )}
    </section>
  )
}
