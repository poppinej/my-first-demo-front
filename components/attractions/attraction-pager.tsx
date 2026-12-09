import Link from 'next/link'

import { attractionHref } from '@/lib/attractions'
import { cn } from '@/lib/utils'

export interface AttractionPagerProps {
  /** 当前页码（从 1 开始） */
  page: number
  /** 后端回显的「是否还有下一页」 */
  hasMore: boolean
  /** 保留在翻页链接上的城市筛选 */
  city?: string
  /** 保留在翻页链接上的主题筛选 */
  topic?: string
  /** 追加到根节点的样式类 */
  className?: string
}

const LINK_CLASS =
  'rounded-md border border-border px-3 py-1.5 text-sm transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'
const DISABLED_CLASS =
  'cursor-not-allowed rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground/60'

/** 页码翻页条：翻页链接保留当前筛选；不可用的一侧渲染 `aria-disabled` 的禁用态。 */
export default function AttractionPager({
  page,
  hasMore,
  city,
  topic,
  className,
}: AttractionPagerProps) {
  return (
    <nav aria-label="景点翻页" className={cn('flex items-center justify-center gap-3', className)}>
      {page > 1 ? (
        <Link href={attractionHref({ page: page - 1, city, topic })} className={LINK_CLASS}>
          上一页
        </Link>
      ) : (
        <span aria-disabled="true" className={DISABLED_CLASS}>
          上一页
        </span>
      )}
      <span className="text-sm text-muted-foreground">第 {page} 页</span>
      {hasMore ? (
        <Link href={attractionHref({ page: page + 1, city, topic })} className={LINK_CLASS}>
          下一页
        </Link>
      ) : (
        <span aria-disabled="true" className={DISABLED_CLASS}>
          下一页
        </span>
      )}
    </nav>
  )
}
