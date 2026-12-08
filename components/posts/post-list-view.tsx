import Link from 'next/link'

import { POST_PAGE_SIZE, type PostPage } from '@/lib/api'
import { cn } from '@/lib/utils'

import Pagination from './pagination'
import PostCard from './post-card'

export interface PostListViewProps {
  /** 后端返回的分页结果：`items` 为空表示本页没有帖子 */
  page: PostPage
  /** 当前筛选标签，用于标明筛选与保留翻页参数 */
  activeTag?: string
  /** 追加到根节点的样式类 */
  className?: string
}

const LINK_CLASS =
  'rounded-md border border-border px-3 py-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/** 页头的发布主按钮：常驻可见，不按登录态条件渲染（登录门禁在发布页）。 */
const CREATE_LINK_CLASS =
  'inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

interface EmptyStateProps {
  page: number
  activeTag?: string
}

/**
 * 三种空态分开呈现：筛选无结果、页码越界、整站还没有帖子。
 *
 * 越界页不能复用「还没有攻略」——那会让人以为数据丢了；`total` 仍按真实值显示。
 */
function EmptyState({ page, activeTag }: EmptyStateProps) {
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

  if (page > 1) {
    return (
      <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border p-6">
        <p className="font-medium">本页没有帖子</p>
        <p className="text-sm text-muted-foreground">可能刚好翻过了最后一页。</p>
        <Link href="/posts" className={LINK_CLASS}>
          回到第 1 页
        </Link>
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
 * 列表页展示：标题与总数、当前筛选、卡片栅格、空态与分页。
 *
 * 纯展示组件，不取数；页码与标签的合法性由页面层收敛后再传进来。
 */
export default function PostListView({ page, activeTag, className }: PostListViewProps) {
  const size = page.size > 0 ? page.size : POST_PAGE_SIZE
  const totalPages = Math.max(1, Math.ceil(page.total / size))
  const items = page.items ?? []

  return (
    <section aria-labelledby="posts-heading" className={cn('flex flex-col gap-6', className)}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 id="posts-heading" className="text-2xl font-semibold md:text-3xl">
            旅行攻略
          </h1>
          <p className="text-sm text-muted-foreground">共 {page.total} 篇</p>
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

      {items.length > 0 ? (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((post) => (
            <li key={post.id} className="min-w-0">
              <PostCard post={post} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState page={page.page} activeTag={activeTag} />
      )}

      <Pagination page={page.page} totalPages={totalPages} tag={activeTag} />
    </section>
  )
}
