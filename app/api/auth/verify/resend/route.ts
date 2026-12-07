import { forwardAuthRequest } from '@/lib/auth-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** 重发验证码：始终转发真实后端，`AUTH_MOCK=1` 下也不返回本地响应。 */
export async function POST(request: Request): Promise<Response> {
  return forwardAuthRequest(request, '/api/auth/verify/resend')
}

/** 不支持的方法显式导出：Next 的默认 405 没有统一响应体。 */
export function GET(): Response {
  return methodNotAllowed()
}

export const OPTIONS = GET
export const PUT = GET
export const PATCH = GET
export const DELETE = GET
