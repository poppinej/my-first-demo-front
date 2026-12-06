import {
  isMockEnabled,
  mockMethodNotAllowed,
  readJsonBody,
  resolveRegister,
  toMockResponse,
} from '@/lib/auth-mock'
import { forwardAuthRequest } from '@/lib/auth-proxy'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  if (!isMockEnabled()) {
    return forwardAuthRequest(request, '/api/auth/register')
  }

  const parsed = await readJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return toMockResponse(
    resolveRegister(parsed.value, request.url, request.headers.get('x-forwarded-proto')),
  )
}

/** 查询式请求不生效：不下发 cookie，也不修改任何状态。 */
export function GET(): Response {
  return toMockResponse(mockMethodNotAllowed())
}

/**
 * 其余方法显式导出并复用 405 处理器。
 *
 * Next 对未导出的方法也回 405，但响应体为空；规格要求 405 带统一错误体，
 * 因此不能依赖框架默认行为。
 */
export const PUT = GET
export const PATCH = GET
export const DELETE = GET
