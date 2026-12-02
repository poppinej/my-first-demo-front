/** 后端地址只在此处读取，业务代码不得出现后端地址字面量。 */
export const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:8081'

/** 后端统一响应体：`code` 为 0 表示成功，4xxxx 客户端错误，5xxxx 服务端错误。 */
export interface ApiEnvelope<T> {
  code: number
  message: string
  data: T
}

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
export interface HealthStatus {
  status: string
  app: string
  version: string
}

/** 首页运营卡片（后端已过滤下架、按序裁剪）。 */
export interface OpsCard {
  id: string
  title: string
  imageUrl: string
  linkUrl: string
}

/** 首页热门帖子摘要（后端已按时间窗口与筛选条件裁剪，只下发展示字段）。 */
export interface HotPostSummary {
  id: string
  title: string
  source: 'reddit' | 'youtube'
  heatScore: number
  url: string
}

/** 首页热门景点摘要（后端已按评分降序裁剪，只下发展示字段）。 */
export interface AttractionSummary {
  id: string
  name: string
  imageUrl: string
  rating: number
  url: string
}

const TIMEOUT_MS = 5000

/**
 * 在服务端请求后端接口并解包统一响应体。
 *
 * 只做三件事：拼接后端地址、解包响应体、错误归一化；不做重试、缓存或并发控制。
 */
export async function request<T>(path: string): Promise<T> {
  let response: Response

  try {
    response = await fetch(`${BACKEND_URL}${path}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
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
