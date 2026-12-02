import type { OpsCard } from '@/lib/api'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import CardImage from './card-image'

export interface OpsCardsViewProps {
  /** 运营卡片列表，空数组时不渲染任何内容 */
  cards: OpsCard[]
  /** 追加到根节点的样式类 */
  className?: string
}

/**
 * 首页运营卡片展示：三列响应式栅格，整卡为新标签外链。
 *
 * 纯展示组件，不取数；卡片图片失败由 {@link CardImage} 兜底。
 */
export default function OpsCardsView({ cards, className }: OpsCardsViewProps) {
  if (cards.length === 0) {
    return null
  }

  return (
    <div className={cn('grid grid-cols-1 gap-4 md:grid-cols-3', className)}>
      {cards.map((card) => {
        const accessibleName = `${card.title}（在新标签页打开）`

        return (
          <a
            key={card.id}
            href={card.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={accessibleName}
            className="group block rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <Card
              size="sm"
              className="h-full gap-0 overflow-hidden p-0 transition hover:ring-foreground/25"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                <CardImage
                  src={card.imageUrl}
                  alt={card.title}
                  fallbackTestId="ops-card-image-fallback"
                />
              </div>
              <CardHeader className="p-3">
                <CardTitle className="line-clamp-2">{card.title}</CardTitle>
              </CardHeader>
            </Card>
          </a>
        )
      })}
    </div>
  )
}
