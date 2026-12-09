import type { PostListItem, PostSort } from '@/lib/api'

export type { PostSort }

/** 排序入口的展示顺序与文案，供 Tab 与页面解析共用。 */
export const POST_SORTS: readonly { value: PostSort; label: string }[] = [
  { value: 'latest', label: '最新' },
  { value: 'upvotes', label: '最热' },
  { value: 'comments', label: '最多讨论' },
]

/**
 * 追加一次需要的请求参数。
 *
 * 后端只对 `latest` 支持游标（计数排序的排序键是聚合计数，无法用游标续翻），
 * 且游标与页码互斥，因此两种模式各出一支，调用方不需要知道差别。
 */
export type FeedRequest =
  { sort: 'latest'; cursor: string } | { sort: Exclude<PostSort, 'latest'>; page: number }

export interface FeedState {
  sort: PostSort
  /** 已加载到的页码，仅计数排序使用 */
  page: number
  /** 上一页返回的游标，仅最新排序使用 */
  nextCursor: string | null
  hasMore: boolean
}

/**
 * 下一次追加的请求参数；没有更多（或最新排序缺少游标）时返回 `null`。
 *
 * 纯函数：不做请求、不读全局状态，便于单测。
 */
export function nextFeedRequest(state: FeedState): FeedRequest | null {
  if (!state.hasMore) {
    return null
  }

  if (state.sort === 'latest') {
    return state.nextCursor ? { sort: 'latest', cursor: state.nextCursor } : null
  }

  return { sort: state.sort, page: state.page + 1 }
}

/**
 * 追加下一页的结果：按标识去重并保持已有顺序。
 *
 * 计数排序在滚动期间会因他人投票 / 评论而整体位移，同一篇帖子可能再次出现在下一页，
 * 这里静默丢弃重复项。
 */
export function mergePostItems(current: PostListItem[], incoming: PostListItem[]): PostListItem[] {
  const merged = [...current]
  const seen = new Set(current.map((item) => item.id))

  for (const item of incoming) {
    if (!item.id || seen.has(item.id)) {
      continue
    }

    seen.add(item.id)
    merged.push(item)
  }

  return merged
}
