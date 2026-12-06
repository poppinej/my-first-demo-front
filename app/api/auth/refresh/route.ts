import { forwardAuthRequest } from '@/lib/auth-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** 续期：凭证只从 `refresh_token` cookie 读取，请求体不参与判定。 */
export async function POST(request: Request): Promise<Response> {
  return forwardAuthRequest(request, '/api/auth/refresh')
}

/**
 * 其余方法显式导出并复用 405 处理器。
 *
 * Next 对未导出的方法也回 405，但响应体为空；规格要求 405 带统一错误体。
 * 不直接 `export const GET = methodNotAllowed`：真实调用会传入 `Request`，
 * 会被当成 `message` 参数，响应体随之错乱。
 */
export function GET(): Response {
  return methodNotAllowed()
}

export const PUT = GET
export const PATCH = GET
export const DELETE = GET
