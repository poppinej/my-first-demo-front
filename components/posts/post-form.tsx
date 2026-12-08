'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import {
  normalizePostFailure,
  POST_NETWORK_ERROR_MESSAGE,
  toCreatePayload,
  toUpdatePayload,
  validatePost,
  type PostFailure,
  type PostFieldErrors,
  type PostFormValues,
  type PostSnapshot,
  type PostStatus,
} from '@/lib/post-form'
import { createPost, updatePost } from '@/lib/posts-client'
import { cn } from '@/lib/utils'

import CoverInput from './cover-input'
import MarkdownEditor from './markdown-editor'
import TagInput from './tag-input'

const BUTTON_BASE =
  'rounded-md px-4 py-2 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'
const PRIMARY_BUTTON = `${BUTTON_BASE} bg-primary text-primary-foreground hover:bg-primary/90`
const SECONDARY_BUTTON = `${BUTTON_BASE} border border-border text-foreground hover:bg-muted`
const INPUT_BASE =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

function readCreatedId(body: unknown): string | null {
  const data = (body as { data?: unknown } | null)?.data
  const id = (data as { id?: unknown } | null)?.id

  return typeof id === 'string' ? id : null
}

/**
 * 发布表单：标题、Markdown 正文、封面与标签 + 「存草稿」「发布」两个动作。
 *
 * 同时服务发布与编辑：传入 `postId` 与 `initial` 即进入编辑模式，提交改走 PATCH，
 * 且只提交改动项（后端 PATCH 是「省略即保持原值」）。
 *
 * 提交前先做与后端一致的本地校验，能拦下的错误不发请求；失败按类型分流
 * （字段标红 / 未验证去验证页 / 凭证失效去登录 / 锁定倒计时 / 其余展示 `message`）。
 * 提交期间两个按钮都禁用，避免重复提交。
 */
export interface PostFormProps {
  /** 传入帖子标识即为编辑模式。 */
  postId?: string
  /** 编辑模式打开时的快照：用于预填与增量比对。 */
  initial?: PostSnapshot
}

export default function PostForm({ postId, initial }: PostFormProps = {}) {
  const router = useRouter()
  const editing = Boolean(postId && initial)
  const isPublished = initial?.status === 'published'
  const [values, setValues] = useState<PostFormValues>(() => ({
    title: initial?.title ?? '',
    content: initial?.content ?? '',
    coverImage: initial?.coverImage ?? '',
    tags: initial?.tags ?? [],
  }))
  const [fieldErrors, setFieldErrors] = useState<PostFieldErrors>({})
  const [failure, setFailure] = useState<PostFailure | null>(null)
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [lockedSeconds, setLockedSeconds] = useState(0)

  const loginHref = postId
    ? `/login?next=${encodeURIComponent(`/posts/${postId}/edit`)}`
    : '/login?next=%2Fposts%2Fcreate'

  useEffect(() => {
    if (lockedSeconds <= 0) {
      return
    }

    const timer = setTimeout(() => setLockedSeconds((seconds) => seconds - 1), 1000)

    return () => clearTimeout(timer)
  }, [lockedSeconds])

  function update<K extends keyof PostFormValues>(key: K, value: PostFormValues[K]): void {
    setValues((previous) => ({ ...previous, [key]: value }))
    setFieldErrors((previous) => ({ ...previous, [key]: undefined }))
    setNotice('')
  }

  async function submit(status: PostStatus): Promise<void> {
    if (pending || lockedSeconds > 0) {
      return
    }

    const errors = validatePost(values)

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setFailure(null)
      setNotice('')

      return
    }

    if (postId && initial) {
      const payload = toUpdatePayload(initial, values, status)

      // 空补丁会被后端拒绝；没有改动时直接告知，不白跑一次请求。
      if (Object.keys(payload).length === 0) {
        setNotice('没有需要保存的改动')
        setFailure(null)

        return
      }

      await run(() => updatePost(postId, payload), postId)

      return
    }

    await run(() => createPost(toCreatePayload(values, status)), null)
  }

  async function run(request: () => Promise<Response>, knownId: string | null): Promise<void> {
    setPending(true)
    setFailure(null)
    setNotice('')

    try {
      const response = await request()
      const body = (await response.json().catch(() => null)) as unknown

      if (!response.ok) {
        const next = normalizePostFailure(response.status, body)

        setFieldErrors(next.kind === 'field' ? next.fields : {})
        setFailure(next)

        if (next.kind === 'locked' && next.retryAfterSeconds) {
          setLockedSeconds(next.retryAfterSeconds)
        }

        setPending(false)

        return
      }

      const id = knownId ?? readCreatedId(body)

      router.push(id ? `/posts/${id}` : '/posts')
      router.refresh()
      // 导航完成前组件仍挂载；不复位的话按钮会停在禁用态。
      setPending(false)
    } catch {
      setFailure({ kind: 'network', message: POST_NETWORK_ERROR_MESSAGE, fields: {} })
      setPending(false)
    }
  }

  const disabled = pending || lockedSeconds > 0
  const titleId = 'post-title'
  const contentId = 'post-content'

  return (
    <form
      className="flex flex-col gap-6"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit('published')
      }}
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={titleId} className="text-sm font-medium">
          标题
        </label>
        <input
          id={titleId}
          type="text"
          value={values.title}
          maxLength={200}
          aria-describedby={fieldErrors.title ? `${titleId}-error` : undefined}
          aria-invalid={fieldErrors.title ? true : undefined}
          onChange={(event) => update('title', event.target.value)}
          className={cn(INPUT_BASE, fieldErrors.title && 'border-destructive')}
        />
        {fieldErrors.title ? (
          <p id={`${titleId}-error`} className="text-sm text-destructive">
            {fieldErrors.title}
          </p>
        ) : null}
      </div>

      <MarkdownEditor
        id={contentId}
        label="正文"
        value={values.content}
        describedBy={fieldErrors.content ? `${contentId}-error` : undefined}
        invalid={Boolean(fieldErrors.content)}
        onChange={(next) => update('content', next)}
      />
      {fieldErrors.content ? (
        <p id={`${contentId}-error`} className="text-sm text-destructive">
          {fieldErrors.content}
        </p>
      ) : null}

      <CoverInput
        id="post-cover"
        value={values.coverImage}
        describedBy={fieldErrors.coverImage ? 'post-cover-error' : undefined}
        invalid={Boolean(fieldErrors.coverImage)}
        onChange={(next) => update('coverImage', next)}
      />

      <TagInput
        id="post-tags"
        value={values.tags}
        describedBy={fieldErrors.tags ? 'post-tags-error' : undefined}
        invalid={Boolean(fieldErrors.tags)}
        onChange={(next) => update('tags', next)}
      />
      {fieldErrors.tags ? (
        <p id="post-tags-error" className="text-sm text-destructive">
          {fieldErrors.tags}
        </p>
      ) : null}

      {failure ? (
        <div
          role="alert"
          className="flex flex-col gap-1 rounded-md border border-destructive/40 p-3 text-sm"
        >
          <p className="text-destructive">{failure.message}</p>
          {failure.kind === 'unverified' ? (
            <Link href="/verify" className="text-primary underline-offset-4 hover:underline">
              去验证邮箱
            </Link>
          ) : null}
          {failure.kind === 'auth' ? (
            <Link href={loginHref} className="text-primary underline-offset-4 hover:underline">
              重新登录
            </Link>
          ) : null}
          {failure.kind === 'locked' && lockedSeconds > 0 ? (
            <p>请 {lockedSeconds} 秒后再试。</p>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() => void submit('draft')}
          className={SECONDARY_BUTTON}
        >
          {editing ? (isPublished ? '撤回为草稿' : '保存草稿') : '存草稿'}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => void submit('published')}
          className={PRIMARY_BUTTON}
        >
          {editing && isPublished ? '保存' : '发布'}
        </button>
        <span role="status" className="text-sm text-muted-foreground">
          {pending ? '提交中…' : notice}
        </span>
      </div>
    </form>
  )
}
