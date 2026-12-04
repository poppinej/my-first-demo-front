import {
  isMockEnabled,
  mockDisabled,
  mockMethodNotAllowed,
  readJsonBody,
  resolveRegister,
  toMockResponse,
} from '@/lib/auth-mock'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  if (!isMockEnabled()) {
    return toMockResponse(mockDisabled())
  }

  const parsed = await readJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return toMockResponse(resolveRegister(parsed.value, request.url))
}

/** 查询式请求不生效：不下发 cookie，也不修改任何状态。 */
export function GET(): Response {
  return toMockResponse(mockMethodNotAllowed())
}
