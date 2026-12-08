'use client'

import { useState, type KeyboardEvent } from 'react'

import { TAG_MAX_COUNT, validateTag } from '@/lib/post-form'
import { cn } from '@/lib/utils'

export interface TagInputProps {
  id: string
  value: string[]
  onChange: (tags: string[]) => void
  /** 关联外部说明文本（例如整表级的提示） */
  describedBy?: string
  /** 是否由外部标记为非法（提交失败时） */
  invalid?: boolean
  className?: string
}

/**
 * 标签输入：回车或逗号生成一项，可逐项移除。
 *
 * 只接受小写 kebab-case；大写、空格、下划线一律拒绝并就地提示，不做静默纠正——
 * 静默把小写化后存下去，作者会看到与输入不一致的标签。
 */
export default function TagInput({
  id,
  value,
  onChange,
  describedBy,
  invalid,
  className,
}: TagInputProps) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedByIds = [describedBy, hintId, error ? errorId : undefined]
    .filter(Boolean)
    .join(' ')

  function commit(raw: string): void {
    const tag = raw.trim().replace(/,$/, '').trim()

    if (!tag) {
      setDraft('')
      return
    }

    if (value.includes(tag)) {
      setDraft('')
      setError('')
      return
    }

    if (value.length >= TAG_MAX_COUNT) {
      setDraft('')
      setError(`标签最多 ${TAG_MAX_COUNT} 个`)
      return
    }

    const message = validateTag(tag)

    if (message) {
      setError(message)
      return
    }

    onChange([...value, tag])
    setDraft('')
    setError('')
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault()
      commit(draft)
    }
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        标签
      </label>

      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {value.map((tag) => (
            <li
              key={tag}
              className="flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs"
            >
              <span>#{tag}</span>
              <button
                type="button"
                aria-label={`移除标签 ${tag}`}
                onClick={() => onChange(value.filter((item) => item !== tag))}
                className="rounded-sm px-1 text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <input
        id={id}
        type="text"
        value={draft}
        aria-describedby={describedByIds}
        aria-invalid={invalid || error ? true : undefined}
        placeholder="输入后按回车或逗号，例如 city-walk"
        onChange={(event) => {
          const next = event.target.value

          if (next.includes(',')) {
            commit(next)
            return
          }

          setDraft(next)
          setError('')
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
          (invalid || error) && 'border-destructive',
        )}
      />

      <p id={hintId} className="text-xs text-muted-foreground">
        小写字母、数字与连字符，最多 {TAG_MAX_COUNT} 个。
      </p>

      {error ? (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
