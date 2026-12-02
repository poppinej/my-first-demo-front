import type { HotPostSummary } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface HotPostsViewProps {
  /** 热门帖子列表，空数组时展示空态文案 */
  posts: HotPostSummary[]
  /** 追加到根节点的样式类 */
  className?: string
}

const SOURCE_LABELS: Record<HotPostSummary['source'], string> = {
  reddit: 'Reddit',
  youtube: 'YouTube',
}

/**
 * 首页热门帖子展示：卡片内单列列表，每行为新标签外链。
 *
 * 纯展示组件，不取数；空列表时展示可见空态而非静默隐藏。
 */
export default function HotPostsView({ posts, className }: HotPostsViewProps) {
  return (
    <Card className={cn('h-full', className)}>
      <CardHeader>
        <CardTitle>热门帖子</CardTitle>
      </CardHeader>
      <CardContent>
        {posts.length === 0 ? (
          <p className="text-sm text-muted-foreground">暂无热门帖子</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {posts.map((post) => (
              <li key={post.id}>
                <a
                  href={post.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${post.title}（在新标签页打开）`}
                  className="flex min-w-0 flex-col gap-1 rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span className="line-clamp-2 text-sm font-medium">{post.title}</span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{SOURCE_LABELS[post.source]}</span>
                    <span>热度 {post.heatScore}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
