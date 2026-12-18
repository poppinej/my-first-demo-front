import { BACKEND_URL } from '@/lib/api'

/** 上游不可达时对外的默认文案：不泄漏后端地址与异常细节。 */
export const UPSTREAM_UNAVAILABLE_MESSAGE = '服务暂时不可用，请稍后再试'

const TIMEOUT_MS = 5000

/** 转发可选项：目前只有降级文案，按业务域覆盖。 */
export interface ForwardBackendOptions {
  unavailableMessage?: string
}

/**
 * 逐条读取 `Set-Cookie`。
 *
 * `Headers.get('set-cookie')` 会把多条同名头折叠成一条，只回传一枚 cookie
 * 正好会让续期链路失效，因此优先用 `getSetCookie()`。
 */
function readSetCookies(headers: Headers): string[] {
  const candidate = headers as Headers & { getSetCookie?: () => string[] }

  if (typeof candidate.getSetCookie === 'function') {
    return candidate.getSetCookie()
  }

  const single = headers.get('set-cookie')

  return single ? [single] : []
}

/** 502 的响应体：与统一信封一致，`code` 走 5xxxx 段位。 */
function unavailableResponse(message: string): Response {
  const body = JSON.stringify({ code: 50200, message, data: null })

  return new Response(body, {
    status: 502,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

/** 复制同源请求要带给后端的头：`content-type`、`cookie` 与 `x-forwarded-proto`。 */
function forwardRequestHeaders(request: Request): Headers {
  const headers = new Headers()
  const contentType = request.headers.get('content-type')
  const cookie = request.headers.get('cookie')
  const forwardedProto = request.headers.get('x-forwarded-proto')

  if (contentType) {
    headers.set('content-type', contentType)
  }

  if (cookie) {
    headers.set('cookie', cookie)
  }

  // 上游据此决定 cookie 是否带 `Secure`：漏掉会让生产环境静默丢标记。
  if (forwardedProto) {
    headers.set('x-forwarded-proto', forwardedProto)
  }

  return headers
}

/**
 * 读取要转发的请求体。
 *
 * GET/HEAD 不能带上 body：真实 fetch 会直接抛 TypeError，被上层当成上游故障
 * 降级成 502，`/api/auth/me` 就会恒定不可用。其余方法在没有请求体时
 * （如 DELETE）也不传，避免把空字符串当成载荷。
 */
async function readRequestBody(request: Request): Promise<string | undefined> {
  const bodyless = request.method === 'GET' || request.method === 'HEAD' || request.body === null

  return bodyless ? undefined : request.text()
}

/** 响应体是否声明为 SSE。 */
function isEventStream(headers: Headers): boolean {
  const contentType = headers.get('content-type') ?? ''

  return contentType.toLowerCase().startsWith('text/event-stream')
}

/**
 * 把同源请求转发到后端。
 *
 * 服务端 `fetch` 不会继承浏览器 cookie，必须显式搬运；`content-type` 也要原样
 * 带走，否则后端无法对非 JSON 请求返回 415。拿不到上游响应时统一降级为
 * 502/50200，且不下发任何 `Set-Cookie`。
 */
export async function forwardBackendRequest(
  request: Request,
  path: string,
  options: ForwardBackendOptions = {},
): Promise<Response> {
  const headers = forwardRequestHeaders(request)

  try {
    const requestBody = await readRequestBody(request)

    const upstream = await fetch(`${BACKEND_URL}${path}`, {
      method: request.method,
      headers,
      body: requestBody,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })

    // 读响应体也在 try 内：连接中途断开时 `text()` 会抛错，必须同样降级为 502，
    // 而不是把异常抛给路由、让调用方拿到不可预期的 500。
    const body = await upstream.text()
    const responseHeaders = new Headers()
    const upstreamContentType = upstream.headers.get('content-type')

    if (upstreamContentType) {
      responseHeaders.set('content-type', upstreamContentType)
    }

    for (const cookieValue of readSetCookies(upstream.headers)) {
      responseHeaders.append('set-cookie', cookieValue)
    }

    return new Response(body, {
      status: upstream.status,
      headers: responseHeaders,
    })
  } catch {
    return unavailableResponse(options.unavailableMessage ?? UPSTREAM_UNAVAILABLE_MESSAGE)
  }
}

/**
 * 把同源流式请求转发到后端（SSE 专用）。
 *
 * 与 `forwardBackendRequest` 的差异：
 * - 不套 5 秒超时，直接透传 `request.signal`（浏览器断开 → 路由取消 → 上游取消）；
 * - 上游 2xx 且 `content-type` 为 `text/event-stream` 时直接返回 `upstream.body`，
 *   不读 `text()`、不缓冲，并显式禁止中间层缓存与响应缓冲；
 * - 其余响应（错误信封或非 SSE 2xx）与普通转发一致，整体读取后原样回传。
 */
export async function forwardBackendStream(
  request: Request,
  path: string,
  options: ForwardBackendOptions = {},
): Promise<Response> {
  const headers = forwardRequestHeaders(request)

  try {
    const requestBody = await readRequestBody(request)

    const upstream = await fetch(`${BACKEND_URL}${path}`, {
      method: request.method,
      headers,
      body: requestBody,
      cache: 'no-store',
      signal: request.signal,
    })

    if (upstream.ok && isEventStream(upstream.headers)) {
      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache, no-transform',
          'x-accel-buffering': 'no',
        },
      })
    }

    const body = await upstream.text()
    const responseHeaders = new Headers()
    const upstreamContentType = upstream.headers.get('content-type')

    if (upstreamContentType) {
      responseHeaders.set('content-type', upstreamContentType)
    }

    for (const cookieValue of readSetCookies(upstream.headers)) {
      responseHeaders.append('set-cookie', cookieValue)
    }

    return new Response(body, {
      status: upstream.status,
      headers: responseHeaders,
    })
  } catch {
    return unavailableResponse(options.unavailableMessage ?? UPSTREAM_UNAVAILABLE_MESSAGE)
  }
}
