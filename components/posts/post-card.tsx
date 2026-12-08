import Link from 'next/link'

import type { PostListItem } from '@/lib/api'
import { formatDateTime } from '@/lib/format-date'
import { cn } from '@/lib/utils'

export interface PostCardProps {
  post: PostListItem
  /** 追加到根节点的样式类 */
  className?: string
}

/** 卡片内可聚焦元素的共同样式：可见焦点环，去掉默认 outline。 */
const FOCUS_RING =
  'rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/**
 * 列表卡片：封面、标题、发布时间与标签。
 *
 * 纯展示组件，不取数；发布时间按 `Asia/Shanghai` 在服务端格式化（见 `formatDateTime`）。
 * 封面来自任意用户域名，无法预知 `next/image` 的 `remotePatterns`，因此用原生 `img`
 * 并显式给出 `alt`（ADR-0010 的样式豁免）。
 */
export default function PostCard({ post, className }: PostCardProps) {
  const cover = post.coverImage || ''
  const published = formatDateTime(post.publishedAt)
  const tags = post.tags ?? []

  return (
    <article
      className={cn(
        'flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card',
        className,
      )}
    >
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- 用户内容域名不可预知，见 ADR-0010
        <img
          src={cover}
          alt={post.title}
          loading="lazy"
          className="aspect-[16/9] w-full object-cover"
        />
      ) : null}

      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="text-lg font-semibold">
          <Link
            href={`/posts/${post.id}`}
            className={cn('underline-offset-4 hover:underline', FOCUS_RING)}
          >
            {post.title}
          </Link>
        </h3>

        {published ? (
          <p className="text-xs text-muted-foreground">
            <time dateTime={post.publishedAt}>{published}</time>
          </p>
        ) : null}

        {tags.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <li key={tag}>
                <Link
                  href={`/posts?tag=${encodeURIComponent(tag)}`}
                  className={cn(
                    'inline-block rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground',
                    FOCUS_RING,
                  )}
                >
                  #{tag}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  )
}
