import type { AttractionListItem } from '@/lib/api'
import { cn } from '@/lib/utils'

import AttractionCard from './attraction-card'

export interface AttractionGridProps {
  attractions: AttractionListItem[]
  className?: string
}

/** 景点卡片网格：mobile-first，移动端 1 列、`md` 起 2 列、`lg` 起 3 列。 */
export default function AttractionGrid({ attractions, className }: AttractionGridProps) {
  return (
    <div
      data-testid="attraction-grid"
      className={cn('grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3', className)}
    >
      {attractions.map((attraction) => (
        <AttractionCard key={attraction.id} attraction={attraction} />
      ))}
    </div>
  )
}
