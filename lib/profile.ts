import { cookies } from 'next/headers'

import { BACKEND_URL, type ApiEnvelope, type Payload } from '@/lib/api'

const ACCESS_COOKIE = 'auth_token'
const TIMEOUT_MS = 5000

/** 网络失败与超时的统一可展示文案：与首页、健康检查页同一口径。 */
export const PROFILE_UNAVAILABLE_MESSAGE = '无法连接到后端服务'

/** 会话已失效的状态码：与服务端门禁口径一致。 */
const UNAUTHORIZED_STATUSES = new Set([401, 403, 423])

/**
 * 本人资料：`Payload` 只去掉可选标记，无法表达「字段可能为 null」，
 * 而后端对未设置的头像、简介与昵称一律下发 `null`，因此这三个字段显式放宽。
 */
export type UserProfile = Omit<Payload<'UserProfileResponse'>, 'nickname' | 'avatarUrl' | 'bio'> & {
  nickname: string | null
  avatarUrl: string | null
  bio: string | null
}

/**
 * `/me` 的三分支取数结果。
 *
 * `getCurrentUser()` 把「未登录」与「后端故障」都折叠成 `null`，页面无法区分；
 * 这里显式分开：`unauthorized` 跳登录页，`unavailable` 渲染错误态与重试入口。
 */
export type ProfileView =
  | { state: 'ready'; profile: UserProfile }
  | { state: 'unauthorized' }
  | { state: 'unavailable'; message: string }

/** 只接受契约里的七键：必需键缺失或类型不符时判为不可用，不把半截数据交给页面。 */
function readProfile(data: unknown): UserProfile | null {
  const source = (data ?? {}) as Record<string, unknown>
  const { id, email, createdAt, nickname, avatarUrl, bio, interests } = source

  if (typeof id !== 'string' || typeof email !== 'string' || typeof createdAt !== 'string') {
    return null
  }

  if (!Array.isArray(interests)) {
    return null
  }

  return {
    id,
    email,
    createdAt,
    nickname: typeof nickname === 'string' ? nickname : null,
    avatarUrl: typeof avatarUrl === 'string' ? avatarUrl : null,
    bio: typeof bio === 'string' ? bio : null,
    interests: interests.filter((item): item is string => typeof item === 'string'),
  }
}

/**
 * 服务端读取本人资料并区分三种结果。
 *
 * 只把 `auth_token` 原样转发给后端 `/api/me/profile`，不在服务端调用续期端点；
 * 无凭证时不发请求，直接按未登录处理。
 */
export async function getProfileView(): Promise<ProfileView> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value

  if (!token) {
    return { state: 'unauthorized' }
  }

  let response: Response

  try {
    response = await fetch(`${BACKEND_URL}/api/me/profile`, {
      headers: { cookie: `${ACCESS_COOKIE}=${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    return { state: 'unavailable', message: PROFILE_UNAVAILABLE_MESSAGE }
  }

  if (UNAUTHORIZED_STATUSES.has(response.status)) {
    return { state: 'unauthorized' }
  }

  if (!response.ok) {
    return { state: 'unavailable', message: `请求失败（HTTP ${response.status}）` }
  }

  let body: ApiEnvelope<unknown>

  try {
    body = (await response.json()) as ApiEnvelope<unknown>
  } catch {
    return { state: 'unavailable', message: '响应格式不正确' }
  }

  if (body.code !== 0) {
    return { state: 'unavailable', message: body.message || '响应格式不正确' }
  }

  const profile = readProfile(body.data)

  if (!profile) {
    return { state: 'unavailable', message: '响应格式不正确' }
  }

  return { state: 'ready', profile }
}
