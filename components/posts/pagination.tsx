import Link from 'next/link'

import { cn } from '@/lib/utils'

export interface PaginationProps {
  /** 当前页，从 1 开始 */
  page: number
  /** 总页数，至少为 1 */
  totalPages: number
  /** 当前筛选标签：翻页时保留，避免翻页丢掉筛选 */
  tag?: string
  /** 追加到根节点的样式类 */
  className?: string
}

const LINK_CLASS =
  'rounded-md border border-border px-3 py-1.5 text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none hover:bg-muted'

const DISABLED_CLASS =
  'rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground opacity-50'

/** 列表页地址：`page` 恒定出现，`tag` 仅在筛选时追加。 */
export function postsPageHref(page: number, tag?: string): string {
  const search = new URLSearchParams()

  search.set('page', String(page))

  if (tag) {
    search.set('tag', tag)
  }

  return `/posts?${search.toString()}`
}

/**
 * 上一页 / 下一页导航。
 *
 * 不可用的一侧渲染为带 `aria-disabled` 的文本而非链接：它不可聚焦、不可点击，
 * 但仍在版面上占位，避免翻页时按钮左右跳动。
 */
export default function Pagination({ page, totalPages, tag, className }: PaginationProps) {
  const hasPrev = page > 1
  const hasNext = page < totalPages

  return (
    <nav
      aria-label="分页"
      className={cn(
        'flex items-center justify-between gap-3 border-t border-border pt-4',
        className,
      )}
    >
      {hasPrev ? (
        <Link href={postsPageHref(page - 1, tag)} className={LINK_CLASS}>
          上一页
        </Link>
      ) : (
        <span aria-disabled="true" className={DISABLED_CLASS}>
          上一页
        </span>
      )}

      <p className="text-sm text-muted-foreground">
        第 {page} / {totalPages} 页
      </p>

      {hasNext ? (
        <Link href={postsPageHref(page + 1, tag)} className={LINK_CLASS}>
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
