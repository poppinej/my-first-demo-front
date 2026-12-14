import { forwardBackendRequest } from '@/lib/backend-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** 保存资料：浏览器只访问同源端点，凭证由 `auth_token` cookie 携带。 */
export async function PUT(request: Request): Promise<Response> {
  return forwardBackendRequest(request, '/api/me/profile')
}

/**
 * 其余方法显式导出并复用 405 处理器。
 *
 * Next 对未导出的方法也回 405，但响应体为空；规格要求 405 带统一信封。
 */
export function GET(): Response {
  return methodNotAllowed()
}

export const POST = GET
export const PATCH = GET
export const DELETE = GET
