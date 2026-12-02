import { getHotPosts, type HotPostSummary } from '@/lib/api'

import HotPostsView from './hot-posts-view'

export interface HotPostsProps {
  /** 城市筛选标识，为空时不携带该参数 */
  city?: string
  /** 主题筛选标识，为空时不携带该参数 */
  topic?: string
}

/**
 * 首页热门帖子区块：服务端取数，空数据或请求失败时展示空态。
 *
 * 区块级降级：请求失败不进入错误页，也不影响首页其余区块。
 */
export default async function HotPosts({ city, topic }: HotPostsProps) {
  let posts: HotPostSummary[]

  try {
    posts = await getHotPosts({ city, topic })
  } catch {
    posts = []
  }

  return <HotPostsView posts={posts} />
}
