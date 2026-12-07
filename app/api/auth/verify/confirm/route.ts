import { forwardAuthRequest } from '@/lib/auth-proxy'
import { methodNotAllowed } from '@/lib/http'

export const dynamic = 'force-dynamic'

/**
 * 确认验证码：始终转发真实后端。
 *
 * 与其他 mock 端点不同，这里没有 `isMockEnabled()` 分支：mock 注册不创建账号、不签发
 * 验证码，返回本地成功就是假激活。规格明确要求 `AUTH_MOCK=1` 下仍转发。
 */
export async function POST(request: Request): Promise<Response> {
  return forwardAuthRequest(request, '/api/auth/verify/confirm')
}

/** 不支持的方法显式导出：Next 的默认 405 没有统一响应体。 */
export function GET(): Response {
  return methodNotAllowed()
}

export const OPTIONS = GET
export const PUT = GET
export const PATCH = GET
export const DELETE = GET
