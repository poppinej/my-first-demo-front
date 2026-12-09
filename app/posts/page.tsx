import PostFeed from '@/components/posts/post-feed'
import { RetryButton } from '@/components/retry-button'
import { getPostList, type PostPage } from '@/lib/api'
import { POST_SORTS, type PostSort } from '@/lib/feed'

import { retryPosts } from './actions'

/** 小写 kebab-case：与后端标签校验同源。 */
const TAG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
const TAG_MAX_LENGTH = 32

export interface PostsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** 同名参数重复出现时只取第一个，避免把数组拼进请求。 */
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/** 排序只接受三个枚举值；其余取值按缺省的「最新」处理，不透传给后端。 */
function parseSort(value: string | string[] | undefined): PostSort {
  const raw = first(value)
  const matched = POST_SORTS.find((option) => option.value === raw)

  return matched ? matched.value : 'latest'
}

/** 标签只接受小写 kebab-case（1–32 字符）；其余取值按未筛选处理，不透传给后端。 */
function parseTag(value: string | string[] | undefined): string | undefined {
  const raw = first(value)

  if (!raw || raw.length > TAG_MAX_LENGTH || !TAG_PATTERN.test(raw)) {
    return undefined
  }

  return raw
}

/**
 * 列表页：公开可读，服务端直连后端取数。
 *
 * 排序与标签在这里收敛成合法值后再请求；地址栏的 `page` 已退役（翻页由页内
 * 追加接管），旧链接里的 `page` 被忽略。后端不可达时渲染错误态与重试入口，
 * 不进入空态——空态意味着「确实没有帖子」，与「取不到数据」必须区分。
 */
export default async function PostsPage({ searchParams }: PostsPageProps) {
  const params = await searchParams
  const sort = parseSort(params.sort)
  const tag = parseTag(params.tag)

  let data: PostPage | null = null
  let errorMessage = ''

  try {
    data = await getPostList({ sort, tag })
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : '无法连接到后端服务'
  }

  if (!data) {
    return (
      <section
        role="alert"
        className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-card p-6"
      >
        <h1 className="text-xl font-semibold">攻略列表暂时打不开</h1>
        <p className="text-sm text-muted-foreground">{errorMessage}</p>
        <RetryButton action={retryPosts} label="重试" pendingLabel="重试中…" />
      </section>
    )
  }

  // `key` 绑定排序与筛选：切 Tab 时整棵列表重挂载，旧条目与滚动位置一并清掉。
  return <PostFeed key={`${sort}:${tag ?? ''}`} initialPage={data} sort={sort} tag={tag} />
}
