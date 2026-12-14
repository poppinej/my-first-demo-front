import Link from 'next/link'
import type { ReactNode } from 'react'

import { Avatar } from '@/components/user/avatar'
import type { PostDetail } from '@/lib/api'
import { formatDateTime } from '@/lib/format-date'
import { cn } from '@/lib/utils'

import MarkdownContent from './markdown-content'

export interface PostDetailViewProps {
  post: PostDetail
  /** 当前访问者是否为作者：非作者即使传入了操作区也不渲染 */
  isAuthor: boolean
  /** 作者操作区（编辑 / 删除），由页面注入，组件本身不取数 */
  actions?: ReactNode
  /** 正文之后的区域（互动区与评论区），由页面注入 */
  footer?: ReactNode
  /** 追加到根节点的样式类 */
  className?: string
}

const TAG_CLASS =
  'inline-block rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/**
 * 详情页展示：封面、状态标记、标题、作者区、发布时间、标签、作者操作区与 Markdown 正文。
 *
 * 纯展示组件；草稿状态用文本标记而不是颜色表达。封面与正文图都来自用户域名，
 * 因此走原生 `img`（ADR-0010）。作者区放在标题之后、正文之前，作者名不是链接
 * （公开用户主页尚未提供），头像无地址时走首字符占位。
 */
export default function PostDetailView({
  post,
  isAuthor,
  actions,
  footer,
  className,
}: PostDetailViewProps) {
  const cover = post.coverImage || ''
  const authorName = (post.authorName || '').trim()
  const authorAvatar = (post.authorAvatar || '').trim()
  const published = formatDateTime(post.publishedAt)
  const isDraft = post.status === 'draft'
  const tags = post.tags ?? []

  return (
    <article className={cn('flex flex-col gap-6', className)}>
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- 用户内容域名不可预知，见 ADR-0010
        <img
          src={cover}
          alt={post.title}
          className="max-h-96 w-full rounded-lg border border-border object-cover"
        />
      ) : null}

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {isDraft ? (
            <span className="rounded-full border border-border px-2 py-0.5 text-foreground">
              草稿
            </span>
          ) : null}
          {published ? <time dateTime={post.publishedAt}>{published}</time> : null}
        </div>

        <h1 className="text-2xl font-semibold md:text-4xl">{post.title}</h1>

        {authorName ? (
          <div className="flex items-center gap-3">
            <Avatar size="md" src={authorAvatar} name={authorName} />
            <span className="text-sm font-medium">{authorName}</span>
          </div>
        ) : null}

        {tags.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <li key={tag}>
                <Link href={`/posts?tag=${encodeURIComponent(tag)}`} className={TAG_CLASS}>
                  #{tag}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}

        {isAuthor && actions ? <div>{actions}</div> : null}
      </header>

      <MarkdownContent content={post.content} />

      {footer ? <div className="flex flex-col gap-6">{footer}</div> : null}
    </article>
  )
}
