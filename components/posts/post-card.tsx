import { Bookmark, MessageSquare, ThumbsUp } from 'lucide-react'
import Link from 'next/link'

import { Avatar } from '@/components/user/avatar'
import type { PostListItem } from '@/lib/api'
import { formatCount } from '@/lib/format-count'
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
 * 列表卡片：封面、标题、作者、发布时间、标签与互动统计。
 *
 * 纯展示组件，不取数；发布时间按 `Asia/Shanghai` 在服务端格式化（见 `formatDateTime`）。
 * 封面来自任意用户域名，无法预知 `next/image` 的 `remotePatterns`，因此用原生 `img`
 * 并显式给出 `alt`（ADR-0010 的样式豁免）。
 *
 * 作者行独立于标题与标签：作者名不是链接（个人主页尚未提供），头像复用 `Avatar`，
 * 无头像地址时走首字符占位，不发起图片请求。
 *
 * 统计行是只读信息：图标与数字对读屏隐藏，用 `sr-only` 的完整短语（如「12 个赞」）作为
 * 可访问名称，避免读出「1.2k」这种缩写；收藏数为 0 时整项不渲染。
 */
export default function PostCard({ post, className }: PostCardProps) {
  const cover = post.coverImage || ''
  const authorName = (post.authorName || '').trim()
  const authorAvatar = (post.authorAvatar || '').trim()
  const published = formatDateTime(post.publishedAt)
  const tags = post.tags ?? []
  const upCount = post.upCount ?? 0
  const commentCount = post.commentCount ?? 0
  const collectCount = post.collectCount ?? 0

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

        {authorName ? (
          <div className="flex items-center gap-2">
            <Avatar size="sm" src={authorAvatar} name={authorName} />
            <span className="text-xs text-muted-foreground">{authorName}</span>
          </div>
        ) : null}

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

        <ul className="mt-auto flex flex-wrap items-center gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
          <li className="inline-flex items-center gap-1">
            <ThumbsUp aria-hidden className="size-3.5" />
            <span aria-hidden>{formatCount(upCount)}</span>
            <span className="sr-only">{`${formatCount(upCount)} 个赞`}</span>
          </li>

          <li className="inline-flex items-center gap-1">
            <MessageSquare aria-hidden className="size-3.5" />
            <span aria-hidden>{formatCount(commentCount)}</span>
            <span className="sr-only">{`${formatCount(commentCount)} 条评论`}</span>
          </li>

          {collectCount > 0 ? (
            <li className="inline-flex items-center gap-1">
              <Bookmark aria-hidden className="size-3.5" />
              <span aria-hidden>{formatCount(collectCount)}</span>
              <span className="sr-only">{`${formatCount(collectCount)} 次收藏`}</span>
            </li>
          ) : null}
        </ul>
      </div>
    </article>
  )
}
