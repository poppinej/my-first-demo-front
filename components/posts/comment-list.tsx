'use client'

import CommentItem, { type CommentItemData } from './comment-item'

export interface CommentListProps {
  items: CommentItemData[]
  /** 是否还有下一页 */
  hasMore: boolean
  loadingMore?: boolean
  /** 加载更多失败时的可读文案；非空时以「重试」替代入口 */
  error?: string | null
  onLoadMore: () => void
  currentUserId?: string
  loginHref: string
  onSubmitReply?: (parentId: string, content: string) => Promise<string | null>
  onDelete?: (commentId: string) => Promise<string | null>
}

const ACTION_CLASS =
  'rounded-md border border-border px-3 py-1.5 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

/** 分页边界可能返回已展示的条目（发表后翻页），按 id 去重避免重复渲染。 */
function dedupeById(items: CommentItemData[]): CommentItemData[] {
  const seen = new Set<string>()

  return items.filter((item) => {
    if (!item.id || seen.has(item.id)) {
      return false
    }

    seen.add(item.id)

    return true
  })
}

/**
 * 评论列表：顶层评论按传入顺序渲染，回复由 `CommentItem` 内联；提供空态、加载更多与失败重试。
 *
 * 纯展示组件，分页状态与请求在 `CommentSection`。
 */
export default function CommentList({
  items,
  hasMore,
  loadingMore = false,
  error = null,
  onLoadMore,
  currentUserId,
  loginHref,
  onSubmitReply,
  onDelete,
}: CommentListProps) {
  const visible = dedupeById(items)

  return (
    <div className="space-y-4">
      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">还没有评论，来说点什么吧</p>
      ) : (
        <ul className="space-y-3">
          {visible.map((item) => (
            <li key={item.id} className="rounded-lg border border-border bg-card p-3">
              <CommentItem
                comment={item}
                currentUserId={currentUserId}
                loginHref={loginHref}
                onSubmitReply={onSubmitReply}
                onDelete={onDelete}
              />
            </li>
          ))}
        </ul>
      )}

      {error ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <button type="button" className={ACTION_CLASS} onClick={onLoadMore}>
            重试
          </button>
        </div>
      ) : null}

      {hasMore && !error ? (
        <button type="button" className={ACTION_CLASS} disabled={loadingMore} onClick={onLoadMore}>
          {loadingMore ? '加载中…' : '加载更多'}
        </button>
      ) : null}
    </div>
  )
}
