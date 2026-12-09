import Link from 'next/link'

import type { AttractionSummary } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import CardImage from './card-image'

export interface TopAttractionsViewProps {
  /** 热门景点列表，空数组时展示空态文案 */
  attractions: AttractionSummary[]
  /** 追加到根节点的样式类 */
  className?: string
}

/**
 * 首页热门景点展示：移动端 2 列、桌面 4 列栅格，整卡为新标签外链。
 *
 * 纯展示组件，不取数；图片失败由 {@link CardImage} 兜底，空列表展示可见空态。
 */
export default function TopAttractionsView({ attractions, className }: TopAttractionsViewProps) {
  return (
    <Card className={cn('h-full', className)}>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>热门景点</CardTitle>
          <Link
            href="/attractions"
            className="rounded-sm text-sm text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            查看全部景点
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {attractions.length === 0 ? (
          <p className="text-sm text-muted-foreground">暂无热门景点</p>
        ) : (
          <div data-testid="top-attractions-grid" className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {attractions.map((attraction) => (
              <a
                key={attraction.id}
                href={attraction.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${attraction.name}（在新标签页打开）`}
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
                      sizes="(min-width: 768px) 25vw, 50vw"
                      fallbackTestId="attraction-image-fallback"
                    />
                  </div>
                  <CardHeader className="p-3">
                    <CardTitle className="line-clamp-2">{attraction.name}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      <span aria-label={`评分 ${attraction.rating}（满分 5）`}>
                        评分 {attraction.rating}
                      </span>
                    </p>
                  </CardHeader>
                </Card>
              </a>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
