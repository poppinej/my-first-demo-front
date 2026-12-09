import Link from 'next/link'
import type { MouseEvent } from 'react'

import { POST_SORTS, type PostSort } from '@/lib/feed'
import { cn } from '@/lib/utils'

export interface SortTabsProps {
  /** 当前排序，用于主色高亮与 `aria-current` */
  activeSort: PostSort
  /** 当前筛选标签：切换排序时保留，避免丢掉筛选 */
  tag?: string
  /** 追加到根节点的样式类 */
  className?: string
  /**
   * 点击排序后接管跳转。
   *
   * 容器需要「先清空列表再取新页」，因此把跳转时机交给它；不传时保持链接原生行为。
   */
  onNavigate?: (href: string) => void
}

const TAB_CLASS =
  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/**
 * 排序页地址：`latest` 省略 `sort`（缺省即最新），`tag` 非空时保留筛选。
 *
 * 用链接而不是按钮：排序是页面状态，进地址栏才能刷新、分享与后退。
 */
export function postsSortHref(sort: PostSort, tag?: string): string {
  const search = new URLSearchParams()

  if (sort !== 'latest') {
    search.set('sort', sort)
  }

  if (tag) {
    search.set('tag', tag)
  }

  const query = search.toString()

  return query ? `/posts?${query}` : '/posts'
}

/**
 * 列表排序切换：最新 | 最热 | 最多讨论。
 *
 * 仍然是链接：地址栏可刷新、可分享、可后退；只有容器传入 `onNavigate` 时才接管跳转
 * （用于先清空列表再加载），且放行新窗口与带修饰键的点击。
 */
export default function SortTabs({ activeSort, tag, className, onNavigate }: SortTabsProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (!onNavigate) {
      return
    }

    // 新窗口、中键与「跳到别处」的修饰键保留浏览器默认行为。
    if (event.defaultPrevented || event.button !== 0) {
      return
    }

    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }

    event.preventDefault()
    onNavigate(href)
  }

  return (
    <nav aria-label="排序" className={cn('flex flex-wrap items-center gap-1', className)}>
      {POST_SORTS.map(({ value, label }) => {
        const active = value === activeSort
        const href = postsSortHref(value, tag)

        return (
          <Link
            key={value}
            href={href}
            aria-current={active ? 'page' : undefined}
            onClick={(event) => handleClick(event, href)}
            className={cn(
              TAB_CLASS,
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
