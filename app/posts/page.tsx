import PostListView from '@/components/posts/post-list-view'
import { RetryButton } from '@/components/retry-button'
import { getPostList, type PostPage } from '@/lib/api'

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

/** 页码只接受十进制正整数；`abc`、`0`、负数与非安全整数一律按第 1 页处理。 */
function parsePage(value: string | string[] | undefined): number {
  const raw = first(value)

  if (!raw || !/^\d+$/.test(raw)) {
    return 1
  }

  const page = Number(raw)

  return Number.isSafeInteger(page) && page >= 1 ? page : 1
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
 * 页码与标签在这里收敛成合法值后再请求；后端不可达时渲染错误态与重试入口，
 * 不进入空态——空态意味着「确实没有帖子」，与「取不到数据」必须区分。
 */
export default async function PostsPage({ searchParams }: PostsPageProps) {
  const params = await searchParams
  const page = parsePage(params.page)
  const tag = parseTag(params.tag)

  let data: PostPage | null = null
  let errorMessage = ''

  try {
    data = await getPostList({ page, tag })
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

  return <PostListView page={data} activeTag={tag} />
}
