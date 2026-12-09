import Link from 'next/link'

import { cn } from '@/lib/utils'

export interface PostListViewProps {
  /** 当前条件下的帖子总数（后端下发） */
  total: number
  /** 当前筛选标签：非空时显示「当前筛选」与清除入口 */
  activeTag?: string
  /** 追加到根节点的样式类 */
  className?: string
}

const LINK_CLASS =
  'rounded-md border border-border px-3 py-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/** 页头的发布主按钮：常驻可见，不按登录态条件渲染（登录门禁在发布页）。 */
const CREATE_LINK_CLASS =
  'inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

export interface EmptyStateProps {
  /** 当前筛选标签：非空时提示该标签下没有结果 */
  activeTag?: string
}

/**
 * 两种空态分开呈现：筛选无结果、整站还没有帖子。
 *
 * 「本页没有帖子」随地址栏的 `page` 一起退役——翻页已由页内追加接管，
 * 用户不会再主动翻到一页空数据上。
 */
export function EmptyState({ activeTag }: EmptyStateProps) {
  if (activeTag) {
    return (
      <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border p-6">
        <p className="font-medium">该标签下还没有攻略</p>
        <p className="text-sm text-muted-foreground">
          换个标签看看，或用上面的「清除筛选」浏览全部攻略。
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border p-6">
      <p className="font-medium">还没有攻略</p>
      <p className="text-sm text-muted-foreground">
        这里会展示大家发布的旅行攻略，第一条可以是你的。
      </p>
      <Link href="/posts/create" className={LINK_CLASS}>
        写第一篇
      </Link>
    </div>
  )
}

/**
 * 列表页头：标题、总数、当前筛选与「写攻略」入口。
 *
 * 纯展示组件，不取数；总数与筛选由容器（`PostFeed`）传入，卡片栅格也在容器里渲染，
 * 因为追加后的条目数量不再等于任何一次请求的返回值。
 */
export default function PostListView({ total, activeTag, className }: PostListViewProps) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="flex flex-col gap-1">
        <h1 id="posts-heading" className="text-2xl font-semibold md:text-3xl">
          旅行攻略
        </h1>
        <p className="text-sm text-muted-foreground">共 {total} 篇</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {activeTag ? (
          <p className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">当前筛选：</span>
            <span className="rounded-full border border-border px-2 py-0.5">{activeTag}</span>
            <Link href="/posts" className={LINK_CLASS}>
              清除筛选
            </Link>
          </p>
        ) : null}

        <Link href="/posts/create" className={CREATE_LINK_CLASS}>
          写攻略
        </Link>
      </div>
    </header>
  )
}
