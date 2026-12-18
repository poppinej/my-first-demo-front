import { forwardBackendStream } from '@/lib/backend-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

/** 发送助手消息：只走同源端点，凭证由 `auth_token` cookie 携带，响应为 SSE 流。 */
export async function POST(request: Request): Promise<Response> {
  return forwardBackendStream(request, '/api/assistant/chat')
}

/**
 * 其余方法显式导出并复用 405 处理器。
 *
 * Next 对未导出的方法也回 405，但响应体为空；规格要求 405 带统一信封。
 */
export function GET(): Response {
  return methodNotAllowed()
}

export const PUT = GET
export const PATCH = GET
export const DELETE = GET
