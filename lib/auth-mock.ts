import { methodNotAllowed } from '@/lib/http'

/** mock 端点的唯一开关变量与唯一开启取值。 */
const AUTH_MOCK_ENV = 'AUTH_MOCK'

/** 触发各分支的固定输入：只用于本地与 E2E，与真实后端语义无关。 */
export const MOCK_TRIGGERS = {
  /** 未完成邮箱验证的账号。 */
  unverifiedEmail: 'unverified@example.com',
  /** 已被临时锁定的账号。 */
  lockedEmail: 'locked@example.com',
  /** 触发参数校验失败的账号。 */
  invalidEmail: 'invalid@example.com',
  /** 触发凭证错误的密码。 */
  wrongPassword: 'wrongpass',
  /** 锁定响应的冷却秒数。 */
  lockSeconds: 900,
} as const

/** 统一响应体：与后端约定一致，`code` 为 0 表示成功。 */
export interface MockEnvelope {
  code: number
  message: string
  data: unknown
}

/** 一次 mock 响应的全部内容：状态码、响应体与待下发的 cookie。 */
export interface MockResponsePayload {
  status: number
  body: MockEnvelope
  cookies: string[]
}

/** mock 只在显式开启时生效：默认关闭，避免误把假登录带上线。 */
export function isMockEnabled(): boolean {
  return process.env[AUTH_MOCK_ENV] === '1'
}

function envelope(code: number, message: string, data: unknown = null): MockEnvelope {
  return { code, message, data }
}

/** 请求体不是 JSON 或不合法。 */
export function mockBadRequest(message: string): MockResponsePayload {
  return { status: 400, body: envelope(40000, message), cookies: [] }
}

/**
 * 只接受 POST：GET 等查询式请求不得修改任何状态。
 *
 * 复用统一的 405 处理器，但错误码仍为历史约定的 `40000`：mock 端点不参与
 * 真实端点的 `40500` 口径，改动会破坏既有契约。
 */
export function mockMethodNotAllowed(): Response {
  return methodNotAllowed('仅支持 POST 请求', 40000)
}

function serializeCookie(options: {
  name: string
  value: string
  path: string
  maxAge: number
  secure: boolean
}): string {
  const parts = [
    `${options.name}=${options.value}`,
    `Path=${options.path}`,
    `Max-Age=${options.maxAge}`,
    'HttpOnly',
    'SameSite=Lax',
  ]

  if (options.secure) {
    parts.push('Secure')
  }

  return parts.join('; ')
}

/**
 * 判定一次请求是否应当带 `Secure`。
 *
 * 顺序固定为「`X-Forwarded-Proto` → 请求协议 → 默认 http」：反向代理后
 * 内部一跳永远是 http，只看 `request.url` 会让生产环境静默丢 `Secure`。
 */
function isSecureRequest(requestUrl: string, forwardedProto?: string | null): boolean {
  const firstHop = forwardedProto?.split(',')[0]?.trim().toLowerCase()

  if (firstHop) {
    return firstHop === 'https'
  }

  return requestUrl.startsWith('https://')
}

/**
 * 构造两枚 cookie：access 作用于整站，refresh 只作用于续期端点。
 *
 * `Secure` 按上述顺序判定：本地 `http://` 下加上会被浏览器直接丢弃。
 */
export function buildAuthCookies(requestUrl: string, forwardedProto?: string | null): string[] {
  const secure = isSecureRequest(requestUrl, forwardedProto)
  const nonce = globalThis.crypto.randomUUID()

  return [
    serializeCookie({
      name: 'auth_token',
      value: `mock-access-${nonce}`,
      path: '/',
      maxAge: 900,
      secure,
    }),
    serializeCookie({
      name: 'refresh_token',
      value: `mock-refresh-${nonce}`,
      path: '/api/auth/refresh',
      maxAge: 604800,
      secure,
    }),
  ]
}

/** 带两枚 cookie 的成功响应。 */
export function mockSuccess(
  requestUrl: string,
  message: string,
  forwardedProto?: string | null,
): MockResponsePayload {
  return {
    status: 200,
    body: envelope(0, message),
    cookies: buildAuthCookies(requestUrl, forwardedProto),
  }
}

interface Credentials {
  email: string
  password: string
}

function readCredentials(input: unknown): Credentials | null {
  const source = (input ?? {}) as Record<string, unknown>
  const email = typeof source.email === 'string' ? source.email.trim() : ''
  const password = typeof source.password === 'string' ? source.password : ''

  if (!email || !password) {
    return null
  }

  return { email, password }
}

/**
 * 登录分支表。
 *
 * 顺序对齐契约的状态判定：参数校验 → 锁定 → 未验证 → 凭证错误 → 成功。
 * 失败分支一律不下发 cookie，也不下发清除型 `Set-Cookie`。
 */
export function resolveLogin(
  input: unknown,
  requestUrl: string,
  forwardedProto?: string | null,
): MockResponsePayload {
  const credentials = readCredentials(input)

  if (!credentials) {
    return mockBadRequest('邮箱与密码均为必填项')
  }

  const { email, password } = credentials

  if (email === MOCK_TRIGGERS.invalidEmail) {
    return {
      status: 400,
      body: envelope(40000, '参数校验失败', {
        fields: [{ field: 'email', message: '邮箱格式不正确' }],
      }),
      cookies: [],
    }
  }

  if (email === MOCK_TRIGGERS.lockedEmail) {
    return {
      status: 423,
      body: envelope(42300, '尝试次数过多，请稍后再试', {
        retryAfterSeconds: MOCK_TRIGGERS.lockSeconds,
      }),
      cookies: [],
    }
  }

  if (email === MOCK_TRIGGERS.unverifiedEmail) {
    return { status: 403, body: envelope(40300, '请先完成邮箱验证'), cookies: [] }
  }

  if (password === MOCK_TRIGGERS.wrongPassword) {
    return { status: 401, body: envelope(40100, '邮箱或密码不正确'), cookies: [] }
  }

  return mockSuccess(requestUrl, '登录成功', forwardedProto)
}

/**
 * 注册分支表。
 *
 * 抗枚举：无论邮箱是否已存在都返回同一成功响应，没有任何「已注册」分支。
 */
export function resolveRegister(
  input: unknown,
  requestUrl: string,
  forwardedProto?: string | null,
): MockResponsePayload {
  const credentials = readCredentials(input)

  if (!credentials) {
    return mockBadRequest('邮箱与密码均为必填项')
  }

  if (credentials.email === MOCK_TRIGGERS.invalidEmail) {
    return {
      status: 400,
      body: envelope(40000, '参数校验失败', {
        fields: [{ field: 'email', message: '邮箱格式不正确' }],
      }),
      cookies: [],
    }
  }

  return mockSuccess(requestUrl, '注册成功', forwardedProto)
}

/** 把 mock 载荷落成 HTTP 响应：多个 `Set-Cookie` 逐个 append。 */
export function toMockResponse(payload: MockResponsePayload): Response {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8' })

  for (const cookie of payload.cookies) {
    headers.append('set-cookie', cookie)
  }

  return new Response(JSON.stringify(payload.body), { status: payload.status, headers })
}

/** 请求体解析结果：失败时直接给出待返回的响应。 */
export type JsonBodyResult = { ok: true; value: unknown } | { ok: false; response: Response }

/**
 * 只接受 `application/json` 的请求体。
 *
 * 非 JSON 一律拒绝：契约要求状态变更接口不因携带 cookie 或其它编码而生效。
 * 必须比对分号前的媒体类型：`text/plain; profile=application/json` 属 CORS
 * 简单类型，子串匹配会让它绕过这道边界。
 */
export async function readJsonBody(request: Request): Promise<JsonBodyResult> {
  const mediaType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? ''

  if (mediaType !== 'application/json') {
    return { ok: false, response: toMockResponse(mockBadRequest('请求体必须是 application/json')) }
  }

  try {
    return { ok: true, value: await request.json() }
  } catch {
    return { ok: false, response: toMockResponse(mockBadRequest('请求体不是合法的 JSON')) }
  }
}
