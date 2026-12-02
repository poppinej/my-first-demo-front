import type { ReactNode } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export interface HomeShellProps {
  /** HERO 区插槽内容，缺省渲染骨架占位 */
  hero?: ReactNode
  /** 平台功能导航插槽内容，缺省渲染骨架占位 */
  platformNav?: ReactNode
  /** 运营卡片插槽内容，缺省渲染骨架占位 */
  opsCards?: ReactNode
  /** 城市/主题筛选器插槽内容，缺省渲染骨架占位 */
  cityTopicFilter?: ReactNode
  /** 热门帖子 TOP5 插槽内容，缺省渲染骨架占位 */
  hotPosts?: ReactNode
  /** 热门景点 TOP8 插槽内容，缺省渲染骨架占位 */
  topAttractions?: ReactNode
  /** 追加到根节点的样式类 */
  className?: string
}

interface SlotProps {
  label: string
  children?: ReactNode
}

/** 单个插槽位：语义化 section + 空插槽骨架兜底。 */
function Slot({ label, children }: SlotProps) {
  const isEmpty = children === undefined || children === null

  return (
    <section aria-label={label}>
      {isEmpty ? <Skeleton className="h-32 w-full" /> : children}
    </section>
  )
}

/**
 * 首页布局骨架：六插槽固定顺序、空插槽骨架占位、mobile-first 响应式栅格。
 *
 * 纯布局组件，不取数；插槽内容由装配点（page.tsx）传入。
 */
export default function HomeShell({
  hero,
  platformNav,
  opsCards,
  cityTopicFilter,
  hotPosts,
  topAttractions,
  className,
}: HomeShellProps) {
  return (
    <main className={cn('mx-auto w-full max-w-6xl space-y-6 px-4 pt-6 pb-24', className)}>
      <Slot label="Hero 区">{hero}</Slot>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Slot label="平台功能导航">{platformNav}</Slot>
        <Slot label="运营卡片">{opsCards}</Slot>
      </div>

      <Slot label="城市与主题筛选">{cityTopicFilter}</Slot>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Slot label="热门帖子">{hotPosts}</Slot>
        <Slot label="热门景点">{topAttractions}</Slot>
      </div>
    </main>
  )
}
