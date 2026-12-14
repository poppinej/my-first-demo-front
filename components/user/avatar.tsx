'use client'

import { useState } from 'react'

import { cn } from '@/lib/utils'

export interface AvatarProps {
  /** 头像地址；空值或加载失败时渲染首字符占位 */
  src?: string | null
  /** 用于首字符占位的展示名 */
  name: string
  /** 尺寸：`sm` 32（列表、评论）与 `md` 96（详情、`/me`） */
  size?: 'sm' | 'md'
  /** 图片的可访问名称；缺省用「`name` 的头像」 */
  alt?: string
  /** 追加到根节点的样式类 */
  className?: string
}

const SIZE_CLASS: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'size-8 text-sm',
  md: 'size-24 text-2xl',
}

/** 取展示名的第一个码点；空名回退「用」（派生名「用户」的首字）。 */
function initial(name: string): string {
  return Array.from(name.trim())[0] ?? '用'
}

/**
 * 头像：图片、首字符占位与加载失败兜底。
 *
 * 纯展示组件，不取数、不发额外请求。头像来自任意用户域名，无法预知 `next/image` 的
 * `remotePatterns`，因此用原生 `img` 并显式给出 `alt`（ADR-0010 的样式豁免）。
 *
 * 失败状态按地址记录：地址换成新值后会重新尝试加载，而不是永远停在占位。
 */
export function Avatar({ src, name, size = 'sm', alt, className }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const url = src?.trim() ?? ''
  const showImage = url !== '' && failedSrc !== url

  if (showImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 头像来自任意用户域名，见 ADR-0010
      <img
        src={url}
        alt={alt ?? (name.trim() ? `${name.trim()} 的头像` : '头像')}
        loading="lazy"
        onError={() => setFailedSrc(url)}
        className={cn('rounded-full object-cover', SIZE_CLASS[size], className)}
      />
    )
  }

  return (
    <span
      role="img"
      aria-label={failedSrc ? '头像预览（图片未加载）' : '头像预览'}
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-muted font-semibold text-muted-foreground select-none',
        SIZE_CLASS[size],
        className,
      )}
    >
      <span aria-hidden>{initial(name)}</span>
    </span>
  )
}
