'use client'

import Image from 'next/image'
import { useState } from 'react'

import { cn } from '@/lib/utils'

export interface CardImageProps {
  /** 图片地址（/public 静态路径或合法 http(s) URL） */
  src: string
  /** 图片替代文案，通常为卡片标题 */
  alt: string
  /** 响应式尺寸提示，默认按三列栅格估算 */
  sizes?: string
  /** 失败占位块的 data-testid，便于各区块断言与排查 */
  fallbackTestId?: string
}

/**
 * 卡片图片：`next/image` 填充父容器，加载失败时渲染占位色块。
 *
 * 失败状态局部于图片本身，卡片的标题与跳转链接不受影响。
 */
export default function CardImage({
  src,
  alt,
  sizes = '(min-width: 768px) 33vw, 100vw',
  fallbackTestId = 'card-image-fallback',
}: CardImageProps) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        data-testid={fallbackTestId}
        role="img"
        aria-label={`${alt}（图片占位）`}
        className={cn(
          'absolute inset-0 bg-gradient-to-br from-muted via-muted to-muted-foreground/25',
        )}
      />
    )
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      className="object-cover transition-transform duration-300 group-hover:scale-105"
      onError={() => setFailed(true)}
    />
  )
}
