import Link from 'next/link'

import CardImage from '@/components/home/card-image'
import MarkdownContent from '@/components/posts/markdown-content'
import type { AttractionDetail } from '@/lib/api'
import { attractionTopicLabel } from '@/lib/attractions'
import { cn } from '@/lib/utils'

export interface AttractionDetailViewProps {
  attraction: AttractionDetail
  /** 追加到根节点的样式类 */
  className?: string
}

/**
 * 景点详情展示：封面、名称、城市与主题、评分、简介、实用信息、预订外链与 Markdown 正文。
 *
 * 纯展示组件，不取数。预订外链是页面里唯一在新标签页打开的外部链接；
 * 封面失败由 {@link CardImage} 兜底，其余文字信息不受影响。
 */
export default function AttractionDetailView({ attraction, className }: AttractionDetailViewProps) {
  return (
    <article className={cn('flex flex-col gap-6', className)}>
      <Link
        href="/attractions"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <span aria-hidden="true">←</span>
        返回景点列表
      </Link>

      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-muted">
        <CardImage
          src={attraction.imageUrl}
          alt={attraction.name}
          sizes="(min-width: 1024px) 896px, 100vw"
          fallbackTestId="attraction-detail-image-fallback"
        />
      </div>

      <header className="flex flex-col gap-3">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{attraction.cityName}</span>
          <span aria-hidden="true">·</span>
          <span>{attractionTopicLabel(attraction.topic)}</span>
          <span aria-hidden="true">·</span>
          <span aria-label={`评分 ${attraction.rating}（满分 5）`}>评分 {attraction.rating}</span>
        </p>
        <h1 className="text-2xl font-semibold md:text-4xl">{attraction.name}</h1>
        <p className="text-muted-foreground">{attraction.summary}</p>
      </header>

      <section aria-label="实用信息" className="rounded-xl border border-border bg-card p-4 md:p-5">
        <h2 className="text-lg font-semibold">实用信息</h2>
        <dl className="mt-3 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">地址</dt>
            <dd>{attraction.address}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">开放时间</dt>
            <dd>{attraction.openingHours}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">票价</dt>
            <dd>{attraction.ticketPrice}</dd>
          </div>
        </dl>
        <a
          href={attraction.bookingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          预订
          <span className="sr-only">（在新标签页打开）</span>
        </a>
      </section>

      <MarkdownContent content={attraction.description} />
    </article>
  )
}
