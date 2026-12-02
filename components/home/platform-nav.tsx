import { Globe } from 'lucide-react'

import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import { PLATFORMS, type PlatformEntry } from './platforms'

export interface PlatformNavProps {
  /** 平台列表；缺省使用 PLATFORMS（3 项） */
  platforms?: PlatformEntry[]
  /** 追加到根节点的样式类 */
  className?: string
}

/**
 * 首页平台功能导航：三张平台入口卡片，整卡为新标签外链。
 *
 * 纯静态组件，不取数；图标缺失时渲染兜底占位图标。
 */
export default function PlatformNav({ platforms = PLATFORMS, className }: PlatformNavProps) {
  return (
    <div className={cn('grid grid-cols-1 gap-4 md:grid-cols-3', className)}>
      {platforms.map((platform) => {
        const accessibleName = `${platform.name}（在新标签页打开）`

        return (
          <a
            key={platform.id}
            href={platform.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={accessibleName}
            className="block rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <Card size="sm" className="h-full transition hover:ring-foreground/25">
              <CardHeader>
                <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-foreground">
                  {platform.icon ?? (
                    <Globe size={24} aria-hidden data-testid="platform-icon-fallback" />
                  )}
                </div>
                <CardTitle>{platform.name}</CardTitle>
                {platform.description ? (
                  <CardDescription className="line-clamp-2">{platform.description}</CardDescription>
                ) : null}
              </CardHeader>
            </Card>
          </a>
        )
      })}
    </div>
  )
}
