'use client'

import { useState } from 'react'

import { validateCover } from '@/lib/post-form'
import { cn } from '@/lib/utils'

export interface CoverInputProps {
  id: string
  value: string
  onChange: (value: string) => void
  /** 关联外部说明文本（例如整表级的提示） */
  describedBy?: string
  /** 是否由外部标记为非法（提交失败时） */
  invalid?: boolean
  className?: string
}

/**
 * 封面地址输入 + 预览。
 *
 * 只接受绝对 http(s) 地址；预览失败时保留地址并给出兜底占位——地址本身仍可能可用，
 * 失败的只是当前环境的加载。清空输入即视为「不要封面」，由载荷构造函数决定是否省略。
 */
export default function CoverInput({
  id,
  value,
  onChange,
  describedBy,
  invalid,
  className,
}: CoverInputProps) {
  // 记录「加载失败的是哪个地址」而不是布尔值：地址一变，旧记录自然失效，
  // 预览自动重新尝试，无需在 effect 里重置 state。
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const trimmed = value.trim()
  const error = validateCover(value)
  const showPreview = trimmed.length > 0 && error === null
  const failed = failedSrc !== null && failedSrc === trimmed
  const errorId = `${id}-error`

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        封面图地址
      </label>

      <input
        id={id}
        type="url"
        value={value}
        aria-describedby={[describedBy, error ? errorId : undefined].filter(Boolean).join(' ')}
        aria-invalid={invalid || error ? true : undefined}
        placeholder="https://example.com/cover.jpg（可选）"
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
          (invalid || error) && 'border-destructive',
        )}
      />

      {error ? (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {showPreview ? (
        failed ? (
          <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
            封面预览加载失败
          </p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- 用户内容域名不可预知，见 ADR-0010
          <img
            src={trimmed}
            alt="封面预览"
            onError={() => setFailedSrc(trimmed)}
            className="max-h-48 w-full rounded-md border border-border object-cover"
          />
        )
      ) : null}
    </div>
  )
}
