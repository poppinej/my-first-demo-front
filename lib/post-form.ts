import type { PostCreatePayload, PostUpdatePayload } from '@/lib/posts-client'

/** 与后端 `PostCreateRequest` / `PostUpdateRequest` 的边界保持一致。 */
export const TITLE_MAX = 200
export const CONTENT_MAX = 50000
export const COVER_MAX = 2048
export const TAG_MAX_COUNT = 8
export const TAG_MAX_LENGTH = 32

/** 小写 kebab-case：与后端 `[a-z0-9]+(-[a-z0-9]+)*` 同源。 */
const TAG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
const COVER_PATTERN = /^https?:\/\/\S+$/

/** 表单里可承载错误的字段，与契约的五个字段一一对应。 */
export type PostField = 'title' | 'content' | 'coverImage' | 'tags' | 'status'

export type PostFieldErrors = Partial<Record<PostField, string>>

export type PostStatus = 'draft' | 'published'

/** 失败的归类：决定页面用哪种呈现（标红、跳登录、提示验证、倒计时、通用错误）。 */
export type PostFailureKind = 'field' | 'auth' | 'unverified' | 'locked' | 'unknown' | 'network'

export interface PostFailure {
  kind: PostFailureKind
  /** 可直接展示的文案：字段级未匹配的说明会并入这里。 */
  message: string
  fields: PostFieldErrors
  retryAfterSeconds?: number
}

const POST_FIELDS: ReadonlySet<string> = new Set<PostField>([
  'title',
  'content',
  'coverImage',
  'tags',
  'status',
])

export const POST_NETWORK_ERROR_MESSAGE = '网络异常，请检查连接后重试'

/** 表单的可编辑值：封面与标签用 UI 友好的形态，提交前再转换。 */
export interface PostFormValues {
  title: string
  content: string
  coverImage: string
  tags: string[]
}

/**
 * 按后端边界做本地校验：能在本地拦下的错误不发请求。
 *
 * 返回空对象表示通过；字段集合固定为五个，顺序由页面布局决定，与后端 `data.fields` 无关。
 */
export function validatePost(values: PostFormValues): PostFieldErrors {
  const errors: PostFieldErrors = {}
  const title = values.title.trim()
  const content = values.content
  const cover = values.coverImage.trim()

  if (title.length === 0) {
    errors.title = '标题不能为空'
  } else if (title.length > TITLE_MAX) {
    errors.title = `标题不超过 ${TITLE_MAX} 个字符`
  }

  if (content.trim().length === 0) {
    errors.content = '正文不能为空'
  } else if (content.length > CONTENT_MAX) {
    errors.content = `正文不超过 ${CONTENT_MAX} 个字符`
  }

  if (cover.length > 0) {
    const coverError = validateCover(cover)

    if (coverError) {
      errors.coverImage = coverError
    }
  }

  const tagError = validateTags(values.tags)

  if (tagError) {
    errors.tags = tagError
  }

  return errors
}

function validateTags(tags: string[]): string | null {
  if (tags.length > TAG_MAX_COUNT) {
    return `标签最多 ${TAG_MAX_COUNT} 个`
  }

  for (const tag of tags) {
    const tagError = validateTag(tag)

    if (tagError) {
      return tagError
    }
  }

  return null
}

/** 单个标签的格式校验：空串表示通过，供标签输入组件就地提示。 */
export function validateTag(tag: string): string | null {
  if (tag.length < 1 || tag.length > TAG_MAX_LENGTH) {
    return `标签长度为 1-${TAG_MAX_LENGTH} 个字符`
  }

  if (!TAG_PATTERN.test(tag)) {
    return '标签只能是小写字母、数字与连字符'
  }

  return null
}

/** 封面地址校验：空串表示不填封面，不算错误。 */
export function validateCover(cover: string): string | null {
  const trimmed = cover.trim()

  if (trimmed.length === 0) {
    return null
  }

  if (trimmed.length > COVER_MAX) {
    return `封面地址不超过 ${COVER_MAX} 个字符`
  }

  if (!COVER_PATTERN.test(trimmed)) {
    return '封面地址必须是 http 或 https 绝对地址'
  }

  return null
}

/**
 * 标签规范化：去空白、小写化、去重保序、最多 8 项。
 *
 * 这里只做「能安全提交」的收敛，不作为格式校验入口——非法格式由 `validatePost` 拒绝，
 * 由标签输入组件就地提示。
 */
export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>()
  const normalized: string[] = []

  for (const raw of tags) {
    const tag = raw.trim().toLowerCase()

    if (!tag || seen.has(tag)) {
      continue
    }

    seen.add(tag)
    normalized.push(tag)

    if (normalized.length === TAG_MAX_COUNT) {
      break
    }
  }

  return normalized
}

/** 封面归一：空串表示没有封面，提交时按 `undefined`（创建）或 `null`（编辑）处理。 */
export function normalizeCover(cover: string): string | null {
  const trimmed = cover.trim()

  return trimmed.length > 0 ? trimmed : null
}

/** 归一化响应体形状；后端失败时 `data` 只在参数校验与锁定两种情况下有内容。 */
interface FailureEnvelope {
  code?: number
  message?: string
  data?: {
    fields?: { field?: string; message?: string }[]
    retryAfterSeconds?: number
  } | null
}

/**
 * 把一次写请求的失败收敛成页面能直接消费的结构。
 *
 * 判定依据是响应体里的业务码而不是 HTTP 状态：同源代理在上游不可达时会自己产出 502，
 * 那时 `code` 是 `50200`；只有连信封都没有（例如 fetch 抛错、代理返回非 JSON）才算网络失败。
 */
export function normalizePostFailure(status: number, body: unknown): PostFailure {
  const envelope: FailureEnvelope = (body ?? {}) as FailureEnvelope
  const code = typeof envelope.code === 'number' ? envelope.code : null

  if (code === null) {
    return { kind: 'network', message: POST_NETWORK_ERROR_MESSAGE, fields: {} }
  }

  const message = envelope.message?.trim() || `请求失败（HTTP ${status}）`

  if (code === 40000) {
    const fields: PostFieldErrors = {}
    const unmatched: string[] = []

    for (const item of envelope.data?.fields ?? []) {
      const field = item?.field
      const text = item?.message?.trim()

      if (!text) {
        continue
      }

      if (field && POST_FIELDS.has(field)) {
        fields[field as PostField] = text
      } else {
        unmatched.push(text)
      }
    }

    return { kind: 'field', message: [message, ...unmatched].join('；'), fields }
  }

  if (code === 40100) {
    return { kind: 'auth', message, fields: {} }
  }

  if (code === 40300) {
    return { kind: 'unverified', message, fields: {} }
  }

  if (code === 42300) {
    const retryAfterSeconds = envelope.data?.retryAfterSeconds

    return {
      kind: 'locked',
      message,
      fields: {},
      ...(typeof retryAfterSeconds === 'number' ? { retryAfterSeconds } : {}),
    }
  }

  return { kind: 'unknown', message, fields: {} }
}

/** 创建载荷：封面为空时省略字段，避免空串撞上后端 `https?://` 校验。 */
export function toCreatePayload(values: PostFormValues, status: PostStatus): PostCreatePayload {
  const cover = normalizeCover(values.coverImage)

  return {
    title: values.title.trim(),
    content: values.content,
    ...(cover ? { coverImage: cover } : {}),
    tags: normalizeTags(values.tags),
    status,
  }
}

/** 编辑时的原始快照：只保留参与「是否改动」判断的字段。 */
export interface PostSnapshot {
  title: string
  content: string
  coverImage: string | null
  tags: string[]
  status: PostStatus
}

/**
 * 编辑载荷：只提交真正改过的字段。
 *
 * 清空封面必须提交 `null`（空串过不了后端校验），清空标签提交空数组。
 */
export function toUpdatePayload(
  original: PostSnapshot,
  values: PostFormValues,
  status: PostStatus,
): PostUpdatePayload {
  const payload: PostUpdatePayload = {}
  const title = values.title.trim()

  if (title !== original.title) {
    payload.title = title
  }

  if (values.content !== original.content) {
    payload.content = values.content
  }

  const cover = normalizeCover(values.coverImage)
  const originalCover = original.coverImage?.trim() || null

  if (cover !== originalCover) {
    payload.coverImage = cover
  }

  const tags = normalizeTags(values.tags)

  if (!sameTags(tags, original.tags)) {
    payload.tags = tags
  }

  if (status !== original.status) {
    payload.status = status
  }

  return payload
}

function sameTags(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((tag, index) => tag === right[index])
}
