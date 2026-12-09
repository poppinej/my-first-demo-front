import { COMMENT_PAGE_SIZE, type ApiEnvelope, type Schema } from '@/lib/api'
import { sessionFetch } from '@/lib/session-client'

/** 票的取值：与后端 `VoteType` 的两个可读值一致。 */
export type VoteType = 'up' | 'down'

/** 评论载荷：`parentCommentId` 省略即顶层评论。 */
export type CommentCreatePayload = Schema<'CommentCreateRequest'>

const JSON_HEADERS = { 'content-type': 'application/json' }

/**
 * 浏览器侧互动写端点：全部命中本站同源路由，凭证由 HttpOnly cookie 携带。
 *
 * 返回原始 `Response`：成功时调用方读 `data`（写端点回传完整互动快照或新评论），
 * 失败时按响应体 `message` 与 `code` 分流，不在这一层决定文案。
 */
export function votePost(id: string, type: VoteType): Promise<Response> {
  return sessionFetch(`/api/posts/${encodeURIComponent(id)}/vote`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ type }),
  })
}

/** 收藏切换：后端已收藏则取消，响应回传完整互动快照。 */
export function collectPost(id: string): Promise<Response> {
  return sessionFetch(`/api/posts/${encodeURIComponent(id)}/collect`, { method: 'POST' })
}

/** 发表评论或回复：顶层评论不发送 `parentCommentId` 键。 */
export function createComment(id: string, payload: CommentCreatePayload): Promise<Response> {
  const body = payload.parentCommentId
    ? { content: payload.content, parentCommentId: payload.parentCommentId }
    : { content: payload.content }

  return sessionFetch(`/api/posts/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  })
}

/** 评论分页读取：只用于客户端「加载更多」，首屏由服务端取数。 */
export function fetchComments(id: string, page: number): Promise<Response> {
  const safePage = page > 0 ? Math.floor(page) : 1
  const search = new URLSearchParams()

  search.set('page', String(safePage))
  search.set('size', String(COMMENT_PAGE_SIZE))

  return sessionFetch(`/api/posts/${encodeURIComponent(id)}/comments?${search.toString()}`)
}

/** 删除评论：仅评论作者可用。 */
export function deleteComment(commentId: string): Promise<Response> {
  return sessionFetch(`/api/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' })
}

/**
 * 解析同源代理回来的信封；响应不是 JSON（被网关截断等）时返回 `null`，由调用方按失败处理。
 */
export async function readEnvelope<T>(response: Response): Promise<ApiEnvelope<T> | null> {
  try {
    return (await response.json()) as ApiEnvelope<T>
  } catch {
    return null
  }
}
