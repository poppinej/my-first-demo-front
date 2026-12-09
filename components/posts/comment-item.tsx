'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import type { Comment } from '@/lib/api'
import { formatDateTime } from '@/lib/format-date'
import { cn } from '@/lib/utils'

import CommentInput from './comment-input'

/** 列表项：`pending` 标记本地乐观插入、服务端尚未确认的评论。 */
export type CommentItemData = Comment & { pending?: boolean }

export interface CommentItemProps {
  comment: CommentItemData
  /** 当前登录用户标识；匿名时为空 */
  currentUserId?: string
  /** 匿名点击「回复」时跳转的登录地址 */
  loginHref: string
  /** 提交回复：返回 `null` 表示成功，返回文案表示失败原因 */
  onSubmitReply?: (parentId: string, content: string) => Promise<string | null>
  /** 删除自己评论：返回 `null` 表示成功，返回文案表示失败原因 */
  onDelete?: (commentId: string) => Promise<string | null>
  variant?: 'root' | 'reply'
}

const REPLY_CLASS =
  'rounded-md px-1.5 py-0.5 text-xs text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

const DANGER_CLASS =
  'rounded-md border border-destructive/40 px-2 py-0.5 text-xs text-destructive hover:bg-destructive/10 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

const NEUTRAL_CLASS =
  'rounded-md border border-border px-2 py-0.5 text-xs font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

/**
 * 单条评论：首字徽标 + 展示名 + 时间 + 正文，本人可见删除（两步确认），顶层可展开回复框。
 *
 * 纯列表项，不持有评论集合；删除与回复请求由容器注入，成功后由容器更新列表。
 */
export default function CommentItem({
  comment,
  currentUserId,
  loginHref,
  onSubmitReply,
  onDelete,
  variant = 'root',
}: CommentItemProps) {
  const router = useRouter()
  const [replying, setReplying] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  const isRoot = variant === 'root'
  const replies = comment.replies ?? []
  const deleted = comment.deleted === true
  const pending = comment.pending === true
  const own = Boolean(currentUserId && comment.authorId && comment.authorId === currentUserId)
  const time = formatDateTime(comment.createdAt)
  const initial = comment.authorName ? (Array.from(comment.authorName)[0] ?? '') : ''

  async function handleReply(content: string): Promise<string | null> {
    if (!onSubmitReply) {
      return '暂不支持回复'
    }

    const message = await onSubmitReply(comment.id, content)

    if (!message) {
      setReplying(false)
    }

    return message
  }

  async function handleDelete() {
    if (!onDelete || deleting) {
      return
    }

    setDeleting(true)
    setError('')

    const message = await onDelete(comment.id)

    if (message) {
      setError(message)
      setConfirming(false)
    }

    setDeleting(false)
  }

  return (
    <article className="space-y-2">
      {deleted ? (
        <p className="text-sm text-muted-foreground">该评论已删除</p>
      ) : (
        <div className="flex items-start gap-2">
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground"
          >
            {initial}
          </span>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-sm font-medium text-foreground">{comment.authorName}</span>
              {time ? (
                <time dateTime={comment.createdAt} className="text-xs text-muted-foreground">
                  {time}
                </time>
              ) : null}
              {pending ? <span className="text-xs text-muted-foreground">发布中…</span> : null}
            </div>

            <p className="text-sm break-words whitespace-pre-wrap text-foreground">
              {comment.content}
            </p>

            {isRoot && !pending ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={REPLY_CLASS}
                  onClick={() => {
                    if (!currentUserId) {
                      router.push(loginHref)
                      return
                    }

                    setReplying((open) => !open)
                  }}
                >
                  回复
                </button>

                {own && onDelete ? (
                  confirming ? (
                    <div
                      role="group"
                      aria-label="确认删除评论"
                      className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/40 bg-card px-2 py-1"
                    >
                      <span className="text-xs">确定删除这条评论？</span>
                      <button
                        type="button"
                        className={NEUTRAL_CLASS}
                        disabled={deleting}
                        onClick={() => {
                          setConfirming(false)
                          setError('')
                        }}
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        className={DANGER_CLASS}
                        disabled={deleting}
                        onClick={() => void handleDelete()}
                      >
                        {deleting ? '删除中…' : '确认删除'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={cn(DANGER_CLASS, 'border-transparent')}
                      onClick={() => setConfirming(true)}
                    >
                      删除
                    </button>
                  )
                ) : null}
              </div>
            ) : null}

            {isRoot && replying ? (
              <CommentInput
                autoFocus
                className="mt-2"
                placeholder="写下你的回复…"
                submitLabel="发表回复"
                onCancel={() => setReplying(false)}
                onSubmit={handleReply}
              />
            ) : null}
          </div>
        </div>
      )}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {replies.length > 0 ? (
        <div className="space-y-2 pl-10">
          <p className="text-xs text-muted-foreground">{replies.length} 条回复</p>
          <ul className="space-y-2">
            {replies.map((reply) => (
              <li key={reply.id}>
                <CommentItem
                  comment={reply}
                  currentUserId={currentUserId}
                  loginHref={loginHref}
                  onSubmitReply={onSubmitReply}
                  onDelete={onDelete}
                  variant="reply"
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  )
}
