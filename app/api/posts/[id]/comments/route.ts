import { forwardBackendRequest } from '@/lib/backend-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

interface RouteContext {
  /** Next 16 的动态段参数是 Promise，必须等待后才可读取。 */
  params: Promise<{ id: string }>
}

/** 顶层评论分页：`page` / `size` 查询参数原样透传给后端。 */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params
  const { search } = new URL(request.url)

  return forwardBackendRequest(request, `/api/posts/${encodeURIComponent(id)}/comments${search}`)
}

/** 发表顶层评论或回复：`parentCommentId` 省略即顶层评论。 */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params

  return forwardBackendRequest(request, `/api/posts/${encodeURIComponent(id)}/comments`)
}

/** 其余方法返回 405 统一信封。 */
export function PUT(): Response {
  return methodNotAllowed()
}

export const PATCH = PUT
export const DELETE = PUT
