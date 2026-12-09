import { Bookmark, BookmarkCheck } from 'lucide-react'

import { cn } from '@/lib/utils'

export interface BookmarkButtonProps {
  collected: boolean
  count: number
  /** 请求在途：禁用并保持当前形态 */
  pending?: boolean
  onToggle: () => void
}

const BASE_BUTTON =
  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

const IDLE_CLASS = 'border-border text-muted-foreground hover:text-foreground'
const ACTIVE_CLASS = 'border-primary bg-primary/10 text-primary'

/**
 * 收藏按钮：`Bookmark` / `BookmarkCheck` 切换空心与填充，可访问名称随状态变化。
 *
 * 纯展示组件，不持状态、不发请求；切换语义由容器负责。
 */
export default function BookmarkButton({
  collected,
  count,
  pending = false,
  onToggle,
}: BookmarkButtonProps) {
  const Icon = collected ? BookmarkCheck : Bookmark

  return (
    <button
      type="button"
      aria-pressed={collected}
      aria-label={collected ? '取消收藏' : '收藏'}
      disabled={pending}
      onClick={onToggle}
      className={cn(BASE_BUTTON, collected ? ACTIVE_CLASS : IDLE_CLASS)}
    >
      <Icon aria-hidden className="size-4" />
      <span aria-hidden>{count}</span>
    </button>
  )
}
