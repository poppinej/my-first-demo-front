'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BRAND_NAME } from '@/lib/brand'
import { cn } from '@/lib/utils'

/** HERO 区静态内容。 */
export interface HeroContent {
  /** 品牌标语 */
  slogan: string
  /** 副标题 */
  subtitle: string
  /** 背景图地址（/public 静态路径或合法 http(s) URL） */
  imageUrl: string
  /** 背景图替代文案 */
  imageAlt: string
  /** 搜索框占位提示 */
  searchPlaceholder: string
}

export const DEFAULT_HERO_CONTENT: HeroContent = {
  slogan: 'Explore China the Local Way',
  subtitle: 'One home for the best of China travel',
  imageUrl: '/hero-bg.jpg',
  imageAlt: 'WanderChina 品牌主视觉背景',
  searchPlaceholder: 'Search attractions, posts, cities…',
}

export interface HeroProps {
  /** 静态文案与图片，缺省使用 DEFAULT_HERO_CONTENT */
  content?: HeroContent
  /** 追加到根节点的样式类 */
  className?: string
}

const MAX_KEYWORD_LENGTH = 100

/**
 * 首页 HERO 区：主视觉背景 + 标语 + 副标题 + 搜索框。
 *
 * 搜索仅做跳转（`/search?q=`），不请求任何接口；背景图加载失败时保留渐变兜底。
 */
export default function Hero({ content = DEFAULT_HERO_CONTENT, className }: HeroProps) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [keyword, setKeyword] = useState('')
  const [imageFailed, setImageFailed] = useState(false)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmed = keyword.trim()
    if (!trimmed) {
      // 空提交不跳转，显式回焦，避免移动端键盘收起后用户失去落点。
      inputRef.current?.focus()
      return
    }

    router.push(`/search?q=${encodeURIComponent(trimmed)}`)
  }

  return (
    <section
      aria-label="首页主视觉"
      className={cn(
        'relative isolate flex min-h-[420px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 px-4 py-12 text-center text-white md:min-h-[520px]',
        className,
      )}
    >
      {!imageFailed && (
        <Image
          src={content.imageUrl}
          alt={content.imageAlt}
          fill
          priority
          fetchPriority="high"
          sizes="(min-width: 768px) 1152px, 100vw"
          className="object-cover"
          onError={() => setImageFailed(true)}
        />
      )}

      <div aria-hidden className="absolute inset-0 bg-black/40" />

      <div className="relative z-10 flex w-full max-w-3xl flex-col items-center gap-4">
        <p className="text-xs font-semibold tracking-[0.35em] whitespace-nowrap text-white/90 uppercase md:text-sm">
          {BRAND_NAME}
        </p>
        <h1 className="text-3xl font-bold md:text-5xl">{content.slogan}</h1>
        <p className="text-base text-white/80 md:text-lg">{content.subtitle}</p>

        <form
          aria-label="站内搜索"
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-2 md:max-w-md md:flex-row"
        >
          <Input
            ref={inputRef}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value.slice(0, MAX_KEYWORD_LENGTH))}
            maxLength={MAX_KEYWORD_LENGTH}
            aria-label="搜索关键词"
            placeholder={content.searchPlaceholder}
            className="bg-white/90 text-slate-900 placeholder:text-slate-500"
          />
          <Button type="submit">搜索</Button>
        </form>
      </div>
    </section>
  )
}
