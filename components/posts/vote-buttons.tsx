import { ThumbsDown, ThumbsUp } from 'lucide-react'

import type { VoteType } from '@/lib/interactions-client'
import { cn } from '@/lib/utils'

export interface VoteButtonsProps {
  upCount: number
  downCount: number
  /** 当前用户的票；匿名或未投过票时为空串 */
  userVote?: string
  /** 请求在途：两个按钮一起禁用，避免连点把「改投」变成「取消」 */
  pending?: boolean
  onVote: (type: VoteType) => void
}

const BASE_BUTTON =
  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

const IDLE_CLASS = 'border-border text-muted-foreground hover:text-foreground'
const ACTIVE_CLASS = 'border-primary bg-primary/10 text-primary'

/**
 * 投票按钮组：赞与踩各自显示计数，当前票以 `aria-pressed` 高亮。
 *
 * 纯展示组件，不持状态、不发请求；票的切换语义由容器按快照预测。
 */
export default function VoteButtons({
  upCount,
  downCount,
  userVote = '',
  pending = false,
  onVote,
}: VoteButtonsProps) {
  const upActive = userVote === 'up'
  const downActive = userVote === 'down'

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-pressed={upActive}
        aria-label={`赞 ${upCount}`}
        disabled={pending}
        onClick={() => onVote('up')}
        className={cn(BASE_BUTTON, upActive ? ACTIVE_CLASS : IDLE_CLASS)}
      >
        <ThumbsUp aria-hidden className="size-4" />
        <span aria-hidden>{upCount}</span>
      </button>

      <button
        type="button"
        aria-pressed={downActive}
        aria-label={`踩 ${downCount}`}
        disabled={pending}
        onClick={() => onVote('down')}
        className={cn(BASE_BUTTON, downActive ? ACTIVE_CLASS : IDLE_CLASS)}
      >
        <ThumbsDown aria-hidden className="size-4" />
        <span aria-hidden>{downCount}</span>
      </button>
    </div>
  )
}
