import { forwardBackendRequest } from '@/lib/backend-proxy'

/** 认证端点沿用既有文案：降级提示不随通用转发器一起改变。 */
export const UPSTREAM_UNAVAILABLE_MESSAGE = '认证服务暂时不可用，请稍后再试'

/**
 * 把认证请求转发到后端。
 *
 * 具体转发逻辑（方法/请求体/cookie/content-type/`Set-Cookie` 回传/502 降级）
 * 与帖子写端点共用 `forwardBackendRequest`，这里只固定认证域的降级文案。
 */
export function forwardAuthRequest(request: Request, path: string): Promise<Response> {
  return forwardBackendRequest(request, path, {
    unavailableMessage: UPSTREAM_UNAVAILABLE_MESSAGE,
  })
}
