'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'

import type { PostListItem, PostPage } from '@/lib/api'
import { mergePostItems, nextFeedRequest, type PostSort } from '@/lib/feed'
import { readEnvelope } from '@/lib/interactions-client'
import { fetchPostPage } from '@/lib/posts-client'
import { useInfiniteScroll } from '@/lib/use-infinite-scroll'

import PostCard from './post-card'
import PostListView, { EmptyState } from './post-list-view'
import SortTabs, { postsSortHref } from './sort-tabs'

export interface PostFeedProps {
  /** 服务端取回的首屏数据：条目不在这里重新请求，避免 hydration 抖动 */
  initialPage: PostPage
  /** 当前排序：决定追加用游标还是页码 */
  sort: PostSort
  /** 当前筛选标签：切换排序与追加请求都保留它 */
  tag?: string
}

const GRID_CLASS = 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'

const FOOTER_BUTTON_CLASS =
  'inline-flex items-center rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

const APPEND_ERROR_MESSAGE = '加载失败，请重试'

/** 追加中的占位：三张卡片高度的骨架，避免列表底部突然留白。 */
function FeedSkeletons() {
  return (
    // 底部是 `items-center` 的纵向 flex：不写 `w-full` 时这个栅格会被压成细线。
    <ul aria-hidden="true" className={`${GRID_CLASS} w-full`}>
      {Array.from({ length: 3 }, (_, index) => (
        <li
          key={index}
          data-testid="post-skeleton"
          className="h-48 animate-pulse rounded-lg border border-border bg-muted"
        />
      ))}
    </ul>
  )
}

/**
 * 列表容器：首屏来自服务端，后续由触底或「加载更多」按钮追加。
 *
 * 首屏数据只从 props 进来，`useEffect` 里不再取一次——那会造成首屏闪烁与重复请求。
 * 「已经到底啦」只在真正追加过之后出现：只有几篇帖子的小数据集一进页面就喊「到底」
 * 会让人以为内容被截断了。
 *
 * 切换排序时不依赖 Next 的加载边界（同段搜索参数导航不一定触发 `loading.tsx`）：
 * 点击当下就清空条目、滚回顶部并显示骨架，等新首屏到达后整棵重挂载。
 */
export default function PostFeed({ initialPage, sort, tag }: PostFeedProps) {
  const [items, setItems] = useState<PostListItem[]>(() => initialPage.items ?? [])
  const [page, setPage] = useState(initialPage.page ?? 1)
  const [nextCursor, setNextCursor] = useState<string | null>(initialPage.nextCursor ?? null)
  const [hasMore, setHasMore] = useState(Boolean(initialPage.hasMore))
  const [total, setTotal] = useState(initialPage.total ?? 0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [appended, setAppended] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  const paramsKey = searchParams.toString()
  // 记录点击排序时的地址：与当前地址一致＝新页还没落地，列表保持骨架。
  const [pendingFrom, setPendingFrom] = useState<string | null>(null)
  const switching = pendingFrom !== null && pendingFrom === paramsKey
  const activeHref = postsSortHref(sort, tag)

  // 导航被浏览器后退/前进中止时（地址回到原值），把切换态归位。
  useEffect(() => {
    const reset = () => setPendingFrom(null)

    window.addEventListener('popstate', reset)

    return () => window.removeEventListener('popstate', reset)
  }, [])

  const handleSortNavigate = useCallback(
    (href: string) => {
      // 点在当前排序上：不重载，也不让链接把页面整页刷新。
      if (href === activeHref) {
        return
      }

      setPendingFrom(paramsKey)
      window.scrollTo({ top: 0 })
      router.push(href)
    },
    [activeHref, paramsKey, router],
  )

  const loadMore = useCallback(async () => {
    if (loading) {
      return
    }

    const request = nextFeedRequest({ sort, page, nextCursor, hasMore })

    if (!request) {
      return
    }

    setLoading(true)
    setError('')

    try {
      const body = await readEnvelope<PostPage>(await fetchPostPage({ ...request, tag }))

      if (!body || body.code !== 0 || !body.data) {
        setError(body?.message || APPEND_ERROR_MESSAGE)
        return
      }

      const next = body.data

      setItems((current) => mergePostItems(current, next.items ?? []))
      setPage(next.page ?? page)
      setNextCursor(next.nextCursor ?? null)
      setHasMore(Boolean(next.hasMore))
      setTotal(next.total ?? total)
      setAppended(true)
    } catch {
      setError(APPEND_ERROR_MESSAGE)
    } finally {
      setLoading(false)
    }
  }, [hasMore, loading, nextCursor, page, sort, tag, total])

  const sentinelRef = useInfiniteScroll<HTMLDivElement>({
    disabled: loading || !hasMore || error !== '',
    onReachEnd: loadMore,
  })

  const showEmpty = items.length === 0
  const showEnd = items.length > 0 && !hasMore && appended && !loading
  // 显示「加载更多」与追加可行性用同一判断：游标缺失时不再出现点了没反应的按钮。
  const canLoadMore = Boolean(nextFeedRequest({ sort, page, nextCursor, hasMore }))

  return (
    <section
      aria-labelledby="posts-heading"
      aria-busy={switching || loading}
      className="flex flex-col gap-6"
    >
      <PostListView total={total} activeTag={tag} />
      <SortTabs activeSort={sort} tag={tag} onNavigate={handleSortNavigate} />

      {switching ? (
        <>
          <FeedSkeletons />
          <p role="status" className="sr-only">
            正在切换排序
          </p>
        </>
      ) : showEmpty ? (
        <EmptyState activeTag={tag} />
      ) : (
        <ul className={GRID_CLASS}>
          {items.map((post) => (
            <li key={post.id} className="min-w-0">
              <PostCard post={post} />
            </li>
          ))}
        </ul>
      )}

      {switching ? null : (
        <div className="flex flex-col items-center gap-3">
          <p role="status" className="sr-only">
            {loading ? '正在加载更多' : showEnd ? '列表已全部加载' : ''}
          </p>

          {loading ? <FeedSkeletons /> : null}

          {error ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 text-sm text-destructive"
            >
              <span>{error}</span>
              <button type="button" onClick={loadMore} className={FOOTER_BUTTON_CLASS}>
                重试
              </button>
            </div>
          ) : null}

          {showEnd ? <p className="text-sm text-muted-foreground">已经到底啦</p> : null}

          {canLoadMore && !error ? (
            <button
              type="button"
              onClick={loadMore}
              disabled={loading}
              className={FOOTER_BUTTON_CLASS}
            >
              {loading ? '加载中…' : '加载更多'}
            </button>
          ) : null}

          <div ref={sentinelRef} aria-hidden="true" className="h-px w-full" />
        </div>
      )}
    </section>
  )
}
