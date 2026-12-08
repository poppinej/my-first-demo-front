import { forwardBackendRequest } from '@/lib/backend-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

interface RouteContext {
  /** Next 16 的动态段参数是 Promise，必须等待后才可读取。 */
  params: Promise<{ id: string }>
}

/** 编辑帖子：PATCH 只改传入的字段。 */
export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params

  return forwardBackendRequest(request, `/api/posts/${encodeURIComponent(id)}`)
}

/** 删除帖子。 */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params

  return forwardBackendRequest(request, `/api/posts/${encodeURIComponent(id)}`)
}

/**
 * 其余方法返回 405 统一信封：详情读取在服务端直连后端，不经代理。
 */
export function GET(): Response {
  return methodNotAllowed()
}

export const POST = GET
export const PUT = GET
