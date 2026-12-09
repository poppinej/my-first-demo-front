import { postListSearch, type PostListQuery, type Schema } from '@/lib/api'
import { sessionFetch } from '@/lib/session-client'

/** 创建载荷：`status` 省略时后端按 `draft` 处理。 */
export type PostCreatePayload = Schema<'PostCreateRequest'>

/**
 * 编辑载荷：契约里 `coverImage` 只声明了 `string`，但后端用 `null` 表示清空封面，
 * 空字符串过不了 `https?://` 校验，因此这里显式放宽为 `string | null`。
 */
export type PostUpdatePayload = Omit<Schema<'PostUpdateRequest'>, 'coverImage'> & {
  coverImage?: string | null
}

const JSON_HEADERS = { 'content-type': 'application/json' }

/**
 * 浏览器侧写端点：全部命中本站同源路由，凭证由 HttpOnly cookie 携带。
 *
 * 返回原始 `Response`：成功时调用方读 `data`，失败时交给 `normalizePostFailure()`
 * 按 `code` / `data.fields` 分流，不在这一层决定文案。
 */
export function createPost(payload: PostCreatePayload): Promise<Response> {
  return sessionFetch('/api/posts', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  })
}

/** 局部更新：只提交需要改变的字段，`coverImage: null` 表示清空封面。 */
export function updatePost(id: string, payload: PostUpdatePayload): Promise<Response> {
  return sessionFetch(`/api/posts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  })
}

/** 删除帖子：成功后后端返回空 `data`。 */
export function deletePost(id: string): Promise<Response> {
  return sessionFetch(`/api/posts/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

/**
 * 浏览器侧读取列表：命中本站同源代理，参数与首屏用同一个构造器。
 *
 * 返回原始 `Response`，由调用方用 `readEnvelope()` 解包；追加失败重试时只重发
 * 这一条请求，不影响已渲染的条目。
 */
export function fetchPostPage(query: PostListQuery = {}): Promise<Response> {
  return sessionFetch(`/api/posts?${postListSearch(query)}`)
}
