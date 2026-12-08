'use client'

import dynamic from 'next/dynamic'
import { useMemo } from 'react'

import { escapeRawHtml, safeUrlTransform } from '@/lib/markdown'
import { cn } from '@/lib/utils'

/**
 * 只在浏览器载入编辑器：它的首帧依赖 `document`，服务端渲染没有意义，
 * 关掉 SSR 也避免把整包编辑器塞进首屏 HTML。
 */
const Editor = dynamic(() => import('@uiw/react-md-editor/nohighlight'), {
  ssr: false,
  loading: () => (
    <div
      aria-hidden="true"
      className="h-[360px] w-full animate-pulse rounded-md border border-border bg-muted"
    />
  ),
})

export interface MarkdownEditorProps {
  /** 与外部 `<label htmlFor>` 配对的 id。 */
  id: string
  /** 输入框的可访问名称。 */
  label: string
  value: string
  onChange: (value: string) => void
  /** 关联的提示/错误节点 id。 */
  describedBy?: string
  invalid?: boolean
  className?: string
}

/**
 * Markdown 正文编辑器。
 *
 * 工具栏由 `@uiw/react-md-editor` 提供，预览与详情页共用同一渲染管线；
 * 危险协议与内联 HTML 的处理见 `lib/markdown.ts`。
 */
export default function MarkdownEditor({
  id,
  label,
  value,
  onChange,
  describedBy,
  invalid = false,
  className,
}: MarkdownEditorProps) {
  const previewOptions = useMemo(
    () => ({ remarkPlugins: [escapeRawHtml], urlTransform: safeUrlTransform }),
    [],
  )

  return (
    <div
      data-color-mode="light"
      className={cn('posts-markdown', invalid && 'rounded-md ring-2 ring-destructive', className)}
    >
      <Editor
        value={value}
        onChange={(next) => onChange(next ?? '')}
        preview="live"
        height={360}
        textareaProps={{
          id,
          'aria-label': label,
          'aria-describedby': describedBy,
          'aria-invalid': invalid || undefined,
        }}
        previewOptions={previewOptions}
      />
    </div>
  )
}
