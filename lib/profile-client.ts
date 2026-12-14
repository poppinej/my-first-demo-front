import type { Payload } from '@/lib/api'
import { sessionFetch } from '@/lib/session-client'

/**
 * 资料更新载荷：契约里 `avatarUrl` / `bio` 只声明为 `string`，但后端用 `null`
 * 表示清空，空字符串过不了 `https://` 前缀与长度校验，因此这里显式放宽。
 *
 * PUT 是全量更新：四个键每次都提交，省略键会被后端视为「键缺失」而回 400。
 */
export type ProfileUpdatePayload = Omit<
  Payload<'UserProfileUpdateRequest'>,
  'avatarUrl' | 'bio'
> & {
  avatarUrl: string | null
  bio: string | null
}

const JSON_HEADERS = { 'content-type': 'application/json' }

/**
 * 浏览器侧保存资料：命中本站同源端点，凭证由 HttpOnly cookie 携带。
 *
 * 返回原始 `Response`：成功时调用方读 `data`，失败时交给
 * `normalizeProfileFailure()` 按 `code` / `data.fields` 分流，不在这一层决定文案。
 */
export function saveProfile(payload: ProfileUpdatePayload): Promise<Response> {
  return sessionFetch('/api/me/profile', {
    method: 'PUT',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  })
}
