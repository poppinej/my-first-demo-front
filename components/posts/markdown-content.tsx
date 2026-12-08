'use client'

import MarkdownPreview from '@uiw/react-markdown-preview/nohighlight'

import { escapeRawHtml, safeUrlTransform } from '@/lib/markdown'
import { cn } from '@/lib/utils'

export interface MarkdownContentProps {
  /** Markdown 原文，即后端 `content` 字段。 */
  content: string
  className?: string
}

/**
 * 正文只读渲染。
 *
 * 必须是客户端组件：`@uiw/react-markdown-preview` 内部使用 hooks，在服务端组件里
 * 渲染会直接抛 "useRef only works in Client Components"。加指令后仍会随首屏 SSR，
 * 正文不依赖浏览器 API。
 * 与编辑器预览共用同一套 `@uiw` 渲染管线，并显式关闭 HTML 解析（见 `lib/markdown.ts`），
 * 因此「编辑器里看到什么」与「详情页显示什么」不会出现两套语义。
 */
export default function MarkdownContent({ content, className }: MarkdownContentProps) {
  return (
    <div data-color-mode="light" className={cn('posts-markdown', className)}>
      <MarkdownPreview
        source={content}
        remarkPlugins={[escapeRawHtml]}
        urlTransform={safeUrlTransform}
        className="bg-transparent"
      />
    </div>
  )
}
