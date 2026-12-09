import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import CardImage from '@/components/home/card-image'
import type { AttractionListItem } from '@/lib/api'
import { attractionTopicLabel } from '@/lib/attractions'

export interface AttractionCardProps {
  attraction: AttractionListItem
}

/**
 * 列表页景点卡片：整卡为新标签外链（详情页落地前先跳预订地址）。
 *
 * 不在外层链接上写 aria-label——那会遮蔽卡片内的名称、城市、主题与评分；
 * 「在新标签页打开」的提示改由链接内的隐藏文本提供。
 * 图片失败由 {@link CardImage} 兜底，名称、城市、主题与评分不受影响。
 */
export default function AttractionCard({ attraction }: AttractionCardProps) {
  return (
    <a
      href={attraction.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group block min-w-0 rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <Card
        size="sm"
        className="h-full gap-0 overflow-hidden p-0 transition hover:ring-foreground/25"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
          <CardImage
            src={attraction.imageUrl}
            alt={attraction.name}
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            fallbackTestId="attraction-card-image-fallback"
          />
        </div>
        <CardHeader className="p-4">
          <CardTitle className="line-clamp-2">{attraction.name}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {`${attraction.cityName} · ${attractionTopicLabel(attraction.topic)}`}
          </p>
        </CardHeader>
        <CardContent className="px-4 pt-0 pb-4">
          <p className="line-clamp-2 text-sm text-muted-foreground">{attraction.summary}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            <span aria-label={`评分 ${attraction.rating}（满分 5）`}>评分 {attraction.rating}</span>
          </p>
          <span className="sr-only">（在新标签页打开）</span>
        </CardContent>
      </Card>
    </a>
  )
}
