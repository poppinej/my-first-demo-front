import { forwardBackendRequest } from '@/lib/backend-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** 创建帖子：浏览器只访问同源端点，凭证由 `auth_token` cookie 携带。 */
export async function POST(request: Request): Promise<Response> {
  return forwardBackendRequest(request, '/api/posts')
}

/**
 * 读取列表：`sort` / `tag` / `cursor` / `page` 查询串原样透传给后端。
 *
 * 无限滚动由浏览器发起追加，必须走同源端点（浏览器不直连后端），
 * 这里与评论分页的 GET 代理保持同一写法。
 */
export async function GET(request: Request): Promise<Response> {
  const { search } = new URL(request.url)

  return forwardBackendRequest(request, `/api/posts${search}`)
}

/**
 * 其余方法显式导出并复用 405 处理器。
 *
 * Next 对未导出的方法也回 405，但响应体为空；规格要求 405 带统一信封。
 */
export function PUT(): Response {
  return methodNotAllowed()
}

export const PATCH = PUT
export const DELETE = PUT
