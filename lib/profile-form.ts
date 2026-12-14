import type { ProfileUpdatePayload } from '@/lib/profile-client'

/** 与后端 `UserProfileUpdateRequest` 的边界保持一致。 */
export const NICKNAME_MIN = 2
export const NICKNAME_MAX = 32
export const AVATAR_URL_MAX = 500
export const BIO_MAX = 160
export const INTEREST_MAX_COUNT = 5

/** 表单里可承载错误的字段，与契约的四个字段一一对应。 */
export type ProfileField = 'nickname' | 'avatarUrl' | 'bio' | 'interests'

export type ProfileFieldErrors = Partial<Record<ProfileField, string>>

const PROFILE_FIELDS: ReadonlySet<string> = new Set<ProfileField>([
  'nickname',
  'avatarUrl',
  'bio',
  'interests',
])

/** Unicode Cc 类：与后端「昵称禁控制字符」的校验口径一致。 */
const CONTROL_CHARACTER = /\p{Cc}/u

export const PROFILE_NETWORK_ERROR_MESSAGE = '保存失败，请检查网络后重试'
export const PROFILE_SESSION_EXPIRED_MESSAGE = '登录状态已失效，请重新登录'

/** 失败的归类：字段级错误就地标红，会话失效提示重新登录，其余展示通用文案。 */
export type ProfileFailureKind = 'field' | 'session' | 'unknown' | 'network'

export interface ProfileFailure {
  kind: ProfileFailureKind
  /** 可直接展示的文案：字段级未匹配的说明会并入这里。 */
  message: string
  fields: ProfileFieldErrors
}

/** 表单的可编辑值：四个字段都是受控输入，提交前再归一。 */
export interface ProfileFormValues {
  nickname: string
  avatarUrl: string
  bio: string
  interests: string[]
}

/** 按码点计数：与后端 `codePointCount` 一致，避免 emoji 被算成两个字符。 */
export function codePointLength(value: string): number {
  return Array.from(value).length
}

/**
 * 按后端边界做本地校验：能在本地拦下的错误不发请求。
 *
 * 返回空对象表示通过；字段顺序固定为 nickname → avatarUrl → bio → interests，
 * 与后端 `data.fields` 的顺序口径一致。
 */
export function validateProfile(values: ProfileFormValues): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {}
  const nickname = values.nickname.trim()
  const nicknameLength = codePointLength(nickname)
  const avatarUrl = values.avatarUrl.trim()

  if (nicknameLength === 0) {
    errors.nickname = '昵称不能为空'
  } else if (nicknameLength < NICKNAME_MIN || nicknameLength > NICKNAME_MAX) {
    errors.nickname = `昵称需 ${NICKNAME_MIN}–${NICKNAME_MAX} 个字符`
  } else if (CONTROL_CHARACTER.test(nickname)) {
    errors.nickname = '昵称不能包含控制字符'
  }

  if (avatarUrl.length > 0) {
    if (!avatarUrl.startsWith('https://')) {
      errors.avatarUrl = '头像地址需以 https:// 开头'
    } else if (codePointLength(avatarUrl) > AVATAR_URL_MAX) {
      errors.avatarUrl = `头像地址不能超过 ${AVATAR_URL_MAX} 个字符`
    }
  }

  if (codePointLength(values.bio.trim()) > BIO_MAX) {
    errors.bio = `简介不能超过 ${BIO_MAX} 个字符`
  }

  if (values.interests.length > INTEREST_MAX_COUNT) {
    errors.interests = `兴趣标签最多选择 ${INTEREST_MAX_COUNT} 个`
  }

  return errors
}

/**
 * 归一为全量更新载荷：`PUT` 要求四键齐全。
 *
 * 头像与简介留空时提交 `null`（清空），空串过不了后端校验；昵称去空白后提交。
 */
export function toProfilePayload(values: ProfileFormValues): ProfileUpdatePayload {
  const avatarUrl = values.avatarUrl.trim()
  const bio = values.bio.trim()

  return {
    nickname: values.nickname.trim(),
    avatarUrl: avatarUrl.length > 0 ? avatarUrl : null,
    bio: bio.length > 0 ? bio : null,
    interests: values.interests,
  }
}

/**
 * 把保存成功的响应载荷读回表单值。
 *
 * 只接受契约里的四键：必需键缺失或类型不符时返回 `null`，不用半截数据覆盖用户输入。
 */
export function readProfileValues(data: unknown): ProfileFormValues | null {
  if (typeof data !== 'object' || data === null) {
    return null
  }

  const source = data as Record<string, unknown>

  if (!('nickname' in source) || !('avatarUrl' in source) || !('bio' in source)) {
    return null
  }

  if (!Array.isArray(source.interests)) {
    return null
  }

  const text = (value: unknown): string => (typeof value === 'string' ? value : '')

  return {
    nickname: text(source.nickname),
    avatarUrl: text(source.avatarUrl),
    bio: text(source.bio),
    interests: source.interests.filter((item): item is string => typeof item === 'string'),
  }
}

/** 归一化失败响应体形状；后端失败时 `data` 只在字段校验时带 `fields`。 */
interface FailureEnvelope {
  code?: number
  message?: string
  data?: {
    fields?: { field?: string; message?: string }[]
  } | null
}

/**
 * 把一次保存失败的响应收敛成页面能直接消费的结构。
 *
 * 判定依据是响应体里的业务码而不是 HTTP 状态：同源代理在上游不可达时会自己产出
 * 502/50200；只有连信封都没有（fetch 抛错、代理返回非 JSON）才算网络失败。
 * 401 / 403 / 423 统一按会话失效处理：就地提示并给登录链接，不自动跳转。
 */
export function normalizeProfileFailure(status: number, body: unknown): ProfileFailure {
  const envelope: FailureEnvelope = (body ?? {}) as FailureEnvelope
  const code = typeof envelope.code === 'number' ? envelope.code : null

  if (code === null) {
    return { kind: 'network', message: PROFILE_NETWORK_ERROR_MESSAGE, fields: {} }
  }

  if (code === 40100 || code === 40300 || code === 42300) {
    return { kind: 'session', message: PROFILE_SESSION_EXPIRED_MESSAGE, fields: {} }
  }

  const message = envelope.message?.trim() || `请求失败（HTTP ${status}）`

  if (code === 40000) {
    const fields: ProfileFieldErrors = {}
    const unmatched: string[] = []

    for (const item of envelope.data?.fields ?? []) {
      const field = item?.field
      const text = item?.message?.trim()

      if (!text) {
        continue
      }

      if (field && PROFILE_FIELDS.has(field)) {
        fields[field as ProfileField] = text
      } else {
        unmatched.push(text)
      }
    }

    return { kind: 'field', message: [message, ...unmatched].join('；'), fields }
  }

  return { kind: 'unknown', message, fields: {} }
}
