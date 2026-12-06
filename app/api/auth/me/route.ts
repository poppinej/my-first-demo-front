import { forwardAuthRequest } from '@/lib/auth-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** 当前用户：只读，凭证由 `auth_token` cookie 携带。 */
export async function GET(request: Request): Promise<Response> {
  return forwardAuthRequest(request, '/api/auth/me')
}

/**
 * 其余方法显式导出并复用 405 处理器。
 *
 * Next 对未导出的方法也回 405，但响应体为空；规格要求 405 带统一错误体。
 * 不直接 `export const POST = methodNotAllowed`：真实调用会传入 `Request`，
 * 会被当成 `message` 参数，响应体随之错乱。
 */
export function POST(): Response {
  return methodNotAllowed()
}

export const PUT = POST
export const PATCH = POST
export const DELETE = POST
