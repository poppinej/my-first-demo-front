import { forwardBackendRequest } from '@/lib/backend-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

interface RouteContext {
  /** Next 16 的动态段参数是 Promise，必须等待后才可读取。 */
  params: Promise<{ id: string }>
}

/** 投票切换：请求体为 `{type}`，成功返回完整互动快照。 */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params

  return forwardBackendRequest(request, `/api/posts/${encodeURIComponent(id)}/vote`)
}

/** 其余方法返回 405 统一信封：互动快照的读取在服务端直连后端。 */
export function GET(): Response {
  return methodNotAllowed()
}

export const PUT = GET
export const PATCH = GET
export const DELETE = GET
