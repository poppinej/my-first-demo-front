import type { components } from './api-schema'

/** 后端地址只在此处读取，业务代码不得出现后端地址字面量。 */
export const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:8081'

/**
 * 契约中的单个 schema。
 *
 * 所有代表后端形状的类型都经此别名派生，字段名只在 `api-schema.d.ts` 里出现一次：
 * 后端改名后重新生成，引用旧字段的代码即在类型检查阶段报错。
 */
export type Schema<K extends keyof components['schemas']> = components['schemas'][K]

/**
 * 契约中的 `data` 载荷。
 *
 * springdoc 无法从 `record` 推断必填，生成的属性全部可空；后端实际总是下发这些字段，
 * 因此用 `Required` 复原必填语义。它只去掉 `?`，不罗列字段，改名检测不受影响。
 */
export type Payload<K extends keyof components['schemas']> = Required<Schema<K>>

/**
 * 后端统一响应体：`code` 为 0 表示成功，4xxxx 客户端错误，5xxxx 服务端错误。
 *
 * 字段名取自契约的 `ApiResponseVoid`，只把 `data` 换成调用方声明的载荷；
 * 契约里每个具体信封各自成 schema，这里需要的是可复用的泛型形态。
 */
export type ApiEnvelope<T> = Omit<Schema<'ApiResponseVoid'>, 'data'> & { data: T }

/** 前端统一错误：把网络错误、HTTP 错误码与业务错误码归一化成同一种异常。 */
export class ApiError extends Error {
  readonly code?: number

  constructor(message: string, code?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

/** 后端健康检查载荷。 */
export type HealthStatus = Payload<'HealthStatus'>

/** 首页运营卡片（后端已过滤下架、按序裁剪）。 */
export type OpsCard = Payload<'OpsCardDTO'>

/** 首页热门帖子摘要（后端已按时间窗口与筛选条件裁剪，只下发展示字段）。 */
export type HotPostSummary = Payload<'PostSummaryDTO'>

/** 首页热门景点摘要（后端已按评分降序裁剪，只下发展示字段）。 */
export type AttractionSummary = Payload<'AttractionSummaryDTO'>

/** 当前登录用户（`/api/auth/me` 成功响应的 `data`）。 */
export type AuthUserResponse = Payload<'AuthUserResponse'>

/** 列表页的帖子摘要（不含正文）。 */
export type PostListItem = Payload<'PostListItemResponse'>

/** 详情页帖子（含正文与状态）。 */
export type PostDetail = Payload<'PostDetailResponse'>

/**
 * 列表分页结果。
 *
 * `items` 单独声明：`Payload` 只去掉顶层的可选标记，嵌在数组里的元素仍是全可空形状，
 * 而分页接口的每条条目都是完整的列表项。`nextCursor` 后端会下发 null（offset 与收藏列表），
 * `Required` 无法表达可空，这里显式声明。
 */
export type PostPage = Omit<Payload<'PostPageResponse'>, 'items' | 'nextCursor'> & {
  items: PostListItem[]
  nextCursor: string | null
}

/** 列表排序：取值与后端 `sort` 参数一一对应。 */
export type PostSort = 'latest' | 'upvotes' | 'comments'

/** 列表固定每页 12 条：页码由地址栏 `page` 参数决定。 */
export const POST_PAGE_SIZE = 12

/** 顶层评论固定每页 20 条：与后端默认值一致，「加载更多」按此递增页码。 */
export const COMMENT_PAGE_SIZE = 20

/** 详情页互动快照：投票/收藏计数与调用方个人状态。 */
export type PostInteraction = Payload<'PostInteractionResponse'>

/**
 * 单条评论（顶层评论内联其全部回复）。
 *
 * `Payload` 只去顶层可选标记，无法表达“字段可能为 null”，而后端对已删除评论的
 * `authorId` / `authorName` / `authorAvatar` / `content` 与顶层评论的 `parentCommentId`
 * 会下发 `null`；回复递归同形状，接口总会下发数组。
 */
export type Comment = Omit<
  Payload<'CommentResponse'>,
  'parentCommentId' | 'authorId' | 'authorName' | 'authorAvatar' | 'content' | 'replies'
> & {
  parentCommentId: string | null
  authorId: string | null
  authorName: string | null
  authorAvatar: string | null
  content: string | null
  replies: Comment[]
}

/**
 * 评论分页结果。
 *
 * `items` 与 `PostPage` 同理：`Payload` 只去掉顶层的可选标记，嵌在数组里的元素
 * 仍是全可空形状，因此这里显式声明为完整的评论形状。
 */
export type CommentPage = Omit<Payload<'CommentPageResponse'>, 'items'> & { items: Comment[] }

/** 访问凭证 cookie 名：与 `lib/session.ts` 转发 `/api/auth/me` 时保持一致。 */
const ACCESS_COOKIE = 'auth_token'

const TIMEOUT_MS = 5000

/** `request()` 的可选参数：目前只用于把访问凭证带到后端。 */
export interface RequestOptions {
  headers?: HeadersInit
}

/**
 * 在服务端请求后端接口并解包统一响应体。
 *
 * 只做三件事：拼接后端地址、解包响应体、错误归一化；不做重试、缓存或并发控制。
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response

  try {
    response = await fetch(`${BACKEND_URL}${path}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      // 没有凭证时不下发空的 headers，避免把 `undefined` 交给 fetch。
      ...(options.headers ? { headers: options.headers } : {}),
    })
  } catch {
    throw new ApiError('无法连接到后端服务')
  }

  let body: ApiEnvelope<T>

  try {
    body = (await response.json()) as ApiEnvelope<T>
  } catch {
    if (!response.ok) {
      throw new ApiError(`请求失败（HTTP ${response.status}）`, response.status)
    }

    throw new ApiError('响应格式不正确')
  }

  if (!response.ok || body.code !== 0) {
    throw new ApiError(body.message || '请求失败', body.code)
  }

  return body.data
}

/** 读取后端健康检查状态。 */
export function getHealth(): Promise<HealthStatus> {
  return request<HealthStatus>('/api/health')
}

/** 读取首页运营卡片；不携带城市/主题筛选参数。 */
export function getOpsCards(): Promise<OpsCard[]> {
  return request<OpsCard[]>('/api/home/ops-cards')
}

/** 读取首页热门帖子；城市/主题为空时不拼接对应查询参数。 */
export function getHotPosts(
  query: { city?: string; topic?: string } = {},
): Promise<HotPostSummary[]> {
  const search = new URLSearchParams()

  if (query.city) {
    search.set('city', query.city)
  }

  if (query.topic) {
    search.set('topic', query.topic)
  }

  const searchString = search.toString()

  return request<HotPostSummary[]>(`/api/home/hot-posts${searchString ? `?${searchString}` : ''}`)
}

/** 读取首页热门景点；城市/主题为空时不拼接对应查询参数。 */
export function getAttractions(
  query: { city?: string; topic?: string } = {},
): Promise<AttractionSummary[]> {
  const search = new URLSearchParams()

  if (query.city) {
    search.set('city', query.city)
  }

  if (query.topic) {
    search.set('topic', query.topic)
  }

  const searchString = search.toString()

  return request<AttractionSummary[]>(
    `/api/home/attractions${searchString ? `?${searchString}` : ''}`,
  )
}

/** 景点列表项（列表页卡片：含城市展示信息与主题标签）。 */
export type AttractionListItem = Payload<'AttractionListItemDTO'>

/**
 * 景点分页结果。
 *
 * `items` 单独声明：`Payload` 只去掉顶层的可选标记，嵌在数组里的元素仍是全可空形状，
 * 而分页接口的每条条目都是完整的列表项。
 */
export type AttractionPage = Omit<Payload<'AttractionPageResponse'>, 'items'> & {
  items: AttractionListItem[]
}

/** 城市筛选选项（启用中的城市，按种子顺序）。 */
export type CityOption = Payload<'CityOptionDTO'>

/** 景点列表固定每页 12 条：页码由地址栏 `page` 参数决定。 */
export const ATTRACTION_PAGE_SIZE = 12

/** 景点列表查询参数。 */
export interface AttractionListQuery {
  page?: number
  city?: string
  topic?: string
}

/** 构造景点列表查询串（不含 `?`）；页码小于 1 或非法一律按第 1 页处理。 */
export function attractionListSearch(query: AttractionListQuery = {}): string {
  const search = new URLSearchParams()
  const page = query.page && query.page > 0 ? Math.floor(query.page) : 1

  search.set('page', String(page))
  search.set('size', String(ATTRACTION_PAGE_SIZE))

  if (query.city) {
    search.set('city', query.city)
  }

  if (query.topic) {
    search.set('topic', query.topic)
  }

  return search.toString()
}

/** 读取景点分页列表；前端固定每页 12 条，筛选参数为空时不拼接。 */
export function getAttractionList(query: AttractionListQuery = {}): Promise<AttractionPage> {
  return request<AttractionPage>(`/api/attractions?${attractionListSearch(query)}`)
}

/** 景点详情（详情页：含 Markdown 正文与实用信息）。 */
export type AttractionDetail = Payload<'AttractionDetailDTO'>

/** 读取单个景点详情；不存在或不可见时后端返回 404（{@link ApiError} 的 code 为 40400）。 */
export function getAttractionDetail(slug: string): Promise<AttractionDetail> {
  return request<AttractionDetail>(`/api/attractions/${slug}`)
}

/** 读取城市筛选选项。 */
export function getCityOptions(): Promise<CityOption[]> {
  return request<CityOption[]>('/api/cities')
}

/** 列表查询参数：首屏（Server 端）与追加（同源代理）共用同一份构造逻辑。 */
export interface PostListQuery {
  page?: number
  tag?: string
  sort?: PostSort
  cursor?: string
}

/**
 * 构造列表查询串（不含 `?`）。
 *
 * 页码小于 1 或非法一律按第 1 页处理；`cursor` 非空时只输出 `size` / `sort` / `cursor`，
 * 不输出 `page`——后端规定两者互斥，同时出现会直接返回 400。
 */
export function postListSearch(query: PostListQuery = {}): string {
  const search = new URLSearchParams()

  if (!query.cursor) {
    const page = query.page && query.page > 0 ? Math.floor(query.page) : 1

    search.set('page', String(page))
  }

  search.set('size', String(POST_PAGE_SIZE))

  if (query.tag) {
    search.set('tag', query.tag)
  }

  if (query.sort) {
    search.set('sort', query.sort)
  }

  if (query.cursor) {
    search.set('cursor', query.cursor)
  }

  return search.toString()
}

/**
 * 读取帖子列表。
 *
 * 查询串与前端追加请求共用 `postListSearch`，两处不会出现参数漂移。
 */
export function getPostList(query: PostListQuery = {}): Promise<PostPage> {
  return request<PostPage>(`/api/posts?${postListSearch(query)}`)
}

/**
 * 读取帖子详情。
 *
 * 草稿只对作者可见，因此需要把访问凭证显式转发；匿名阅读不携带任何凭证。
 */
export function getPostDetail(id: string, accessToken?: string): Promise<PostDetail> {
  return request<PostDetail>(`/api/posts/${encodeURIComponent(id)}`, {
    ...(accessToken ? { headers: { cookie: `${ACCESS_COOKIE}=${accessToken}` } } : {}),
  })
}

/**
 * 读取帖子互动快照。
 *
 * 匿名调用同样允许（`userVote` 为空、`userCollected` 为 `false`）；带凭证时才会
 * 返回调用方自己的投票与收藏状态。
 */
export function getInteractions(id: string, accessToken?: string): Promise<PostInteraction> {
  return request<PostInteraction>(`/api/posts/${encodeURIComponent(id)}/interactions`, {
    ...(accessToken ? { headers: { cookie: `${ACCESS_COOKIE}=${accessToken}` } } : {}),
  })
}

/**
 * 读取帖子顶层评论分页（最新在前，回复内联）。
 *
 * 页码小于 1 或非法一律按第 1 页处理；凭证只用于帖子可见性判定。
 */
export function getComments(id: string, accessToken?: string, page = 1): Promise<CommentPage> {
  const safePage = page > 0 ? Math.floor(page) : 1
  const search = new URLSearchParams()

  search.set('page', String(safePage))
  search.set('size', String(COMMENT_PAGE_SIZE))

  return request<CommentPage>(
    `/api/posts/${encodeURIComponent(id)}/comments?${search.toString()}`,
    {
      ...(accessToken ? { headers: { cookie: `${ACCESS_COOKIE}=${accessToken}` } } : {}),
    },
  )
}

/** 最近会话中的单条消息（四个字段后端总会下发，`Payload` 复原必填）。 */
export type AssistantMessage = Payload<'AssistantMessageResponse'>

/**
 * 最近会话：会话标识与按时间正序排列的最近消息。
 *
 * `messages` 元素显式声明为完整形状：`Payload` 只去掉顶层可选标记，
 * 嵌在数组里的元素仍是全可空形状（与 `CommentPage` 先例一致）。
 */
export type AssistantConversation = Omit<Payload<'AssistantConversationResponse'>, 'messages'> & {
  messages: AssistantMessage[]
}

/**
 * 聊天 SSE 事件：按 `type` 收紧各帧必填字段。
 *
 * 契约 schema 的全部属性可空，这里结合 `Schema` 与判别联合给出
 * 解析器校验后的安全形状，避免调用方到处判空。
 */
export type AssistantStreamEvent = Schema<'AssistantStreamEvent'> &
  (
    | { type: 'meta'; conversationId: string }
    | { type: 'delta'; content: string }
    | { type: 'done'; conversationId: string; messageId: string }
    | { type: 'error'; code: number; message: string }
  )
