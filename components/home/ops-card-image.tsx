'use client'

import Image from 'next/image'
import { useState } from 'react'

import { cn } from '@/lib/utils'

export interface OpsCardImageProps {
  /** 图片地址（/public 静态路径或合法 http(s) URL） */
  src: string
  /** 图片替代文案，通常为卡片标题 */
  alt: string
}

/**
 * 运营卡片图片：`next/image` 填充父容器，加载失败时渲染占位色块。
 *
 * 失败状态局部于图片本身，卡片的标题与跳转链接不受影响。
 */
export default function OpsCardImage({ src, alt }: OpsCardImageProps) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        data-testid="ops-card-image-fallback"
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
      sizes="(min-width: 768px) 33vw, 100vw"
      className="object-cover transition-transform duration-300 group-hover:scale-105"
      onError={() => setFailed(true)}
    />
  )
}
