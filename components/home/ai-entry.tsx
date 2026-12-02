'use client'

import { Bot } from 'lucide-react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface AiEntryProps {
  /** 追加到根节点的样式类 */
  className?: string
}

/**
 * 首页悬浮 AI 助手入口：固定在视口右下角，任意滚动位置可见。
 *
 * 以链接语义跳转 `/assistant`，渲染为链接节点，支持右键新标签打开。
 */
export default function AiEntry({ className }: AiEntryProps) {
  return (
    <Button
      asChild
      size="icon-lg"
      aria-label="AI 助手"
      className={cn(
        'fixed right-4 bottom-4 z-50 size-12 rounded-full shadow-lg md:right-6 md:bottom-6',
        className,
      )}
    >
      <Link href="/assistant">
        <Bot aria-hidden className="size-5" />
      </Link>
    </Button>
  )
}
