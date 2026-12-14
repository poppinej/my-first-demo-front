import { cookies } from 'next/headers'

import { BACKEND_URL, type ApiEnvelope, type AuthUserResponse } from '@/lib/api'

/**
 * 可展示的会话用户：只保留账户区需要的字段，状态字段不外泄。
 *
 * 字段名来自契约，`Pick` 只决定裁掉哪些：后端改掉 `id`/`email` 时这里会直接报错。
 * `nickname` 单独声明可空：契约把列生成为必填 `string`，实际存量账号可能是 `null`。
 */
export type SessionUser = Required<Pick<AuthUserResponse, 'id' | 'email'>> & {
  nickname: string | null
}

const ACCESS_COOKIE = 'auth_token'
const TIMEOUT_MS = 5000

/** 从后端载荷里只取 `id`、`email` 与 `nickname`：多余字段一律丢弃，避免误渲染状态或凭证。 */
function readUser(data: unknown): SessionUser | null {
  const source = (data ?? {}) as Record<string, unknown>
  const { id, email, nickname } = source

  if (typeof id !== 'string' || typeof email !== 'string') {
    return null
  }

  return { id, email, nickname: typeof nickname === 'string' ? nickname : null }
}

/**
 * 服务端读取当前用户。
 *
 * 只把 `auth_token` 原样转发给后端 `/api/auth/me`，不解码、不依据载荷渲染；
 * 缺凭证、非 200、网络或超时、响应体不可解析一律按未登录处理。
 *
 * 上游的清除型 `Set-Cookie` 在这里被丢弃：SSR 不能替浏览器清 cookie，
 * 否则一次 access 过期就会变成事实上的登出。
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value

  if (!token) {
    return null
  }

  try {
    const response = await fetch(`${BACKEND_URL}/api/auth/me`, {
      headers: { cookie: `${ACCESS_COOKIE}=${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })

    if (!response.ok) {
      return null
    }

    const body = (await response.json()) as ApiEnvelope<unknown>

    return body.code === 0 ? readUser(body.data) : null
  } catch {
    return null
  }
}
