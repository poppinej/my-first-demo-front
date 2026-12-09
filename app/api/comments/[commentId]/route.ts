import { forwardBackendRequest } from '@/lib/backend-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

interface RouteContext {
  /** Next 16 的动态段参数是 Promise，必须等待后才可读取。 */
  params: Promise<{ commentId: string }>
}

/** 删除评论：仅评论作者可用，删除为软删除。 */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  const { commentId } = await context.params

  return forwardBackendRequest(request, `/api/comments/${encodeURIComponent(commentId)}`)
}

/** 其余方法返回 405 统一信封。 */
export function GET(): Response {
  return methodNotAllowed()
}

export const POST = GET
export const PUT = GET
export const PATCH = GET
