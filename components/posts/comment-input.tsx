'use client'

import { useRef, useState } from 'react'

import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

/** 与后端 `CommentCreateRequest.content` 的长度上限保持一致。 */
export const COMMENT_MAX_LENGTH = 2000

export interface CommentInputProps {
  /** 返回 `null` 表示成功；返回文案则就地展示且保留输入。 */
  onSubmit: (content: string) => Promise<string | null>
  submitLabel?: string
  placeholder?: string
  autoFocus?: boolean
  onCancel?: () => void
  className?: string
}

const CANCEL_CLASS =
  'rounded-md border border-border px-3 py-1.5 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

const SUBMIT_CLASS =
  'rounded-md border border-primary bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

/** 评论输入框：本地校验空值与长度，提交期间禁用并保留正文，成功后清空。 */
export default function CommentInput({
  onSubmit,
  submitLabel = '发布',
  placeholder = '写下你的评论…',
  autoFocus = false,
  onCancel,
  className,
}: CommentInputProps) {
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)

  async function handleSubmit() {
    // 状态更新是异步的：同一帧内的重复点击靠 ref 拦住，避免发出第二个请求。
    if (submitting.current) {
      return
    }

    if (!content.trim()) {
      setError('正文不能为空')
      return
    }

    if (content.length > COMMENT_MAX_LENGTH) {
      setError(`正文不能超过 ${COMMENT_MAX_LENGTH} 字符`)
      return
    }

    submitting.current = true
    setPending(true)
    setError('')

    try {
      const message = await onSubmit(content)

      if (message) {
        setError(message)
        return
      }

      setContent('')
    } catch {
      setError('网络异常，请稍后再试')
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <div className={cn('space-y-2', className)}>
      <Textarea
        aria-label={placeholder}
        aria-invalid={error ? true : undefined}
        autoFocus={autoFocus}
        disabled={pending}
        placeholder={placeholder}
        rows={3}
        value={content}
        className="break-words"
        onChange={(event) => {
          setContent(event.target.value)

          if (error) {
            setError('')
          }
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span aria-hidden className="text-xs text-muted-foreground">
          {content.length} / {COMMENT_MAX_LENGTH}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {onCancel ? (
            <button type="button" className={CANCEL_CLASS} disabled={pending} onClick={onCancel}>
              取消
            </button>
          ) : null}

          <button
            type="button"
            className={SUBMIT_CLASS}
            disabled={pending}
            onClick={() => void handleSubmit()}
          >
            {pending ? '提交中…' : submitLabel}
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
