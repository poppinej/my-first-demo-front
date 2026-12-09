import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import AttractionDetailView from '@/components/attractions/attraction-detail-view'
import { RetryButton } from '@/components/retry-button'
import { ApiError, getAttractionDetail, type AttractionDetail } from '@/lib/api'

import { retryAttractionDetail } from './actions'

/** 标识只接受小写 kebab-case：其余一律按「不存在」处理，不把校验错误透给用户。 */
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** 元数据兜底标题：标识非法、取数失败与不存在同形呈现。 */
const FALLBACK_TITLE = '景点详情'

export interface AttractionDetailPageProps {
  params: Promise<{ slug: string }>
}

/**
 * 景点详情页：公开可读，服务端直连后端取数。
 *
 * 不存在与不可见（草稿、软删、所属城市已下线）后端同形返回 404，页面按 notFound
 * 处理；后端不可达是另一回事，渲染错误态而不是「不存在」。
 */
export default async function AttractionDetailPage({ params }: AttractionDetailPageProps) {
  const { slug } = await params

  if (!SLUG_PATTERN.test(slug)) {
    notFound()
  }

  let detail: AttractionDetail | null = null
  let errorMessage = ''

  try {
    detail = await getAttractionDetail(slug)
  } catch (error) {
    if (error instanceof ApiError && error.code === 40400) {
      notFound()
    }

    errorMessage = error instanceof Error ? error.message : '无法连接到后端服务'
  }

  if (!detail) {
    return (
      <section
        role="alert"
        className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-card p-6"
      >
        <h1 className="text-xl font-semibold">这个景点暂时打不开</h1>
        <p className="text-sm text-muted-foreground">{errorMessage}</p>
        <RetryButton action={retryAttractionDetail} label="重试" pendingLabel="重试中…" />
      </section>
    )
  }

  return <AttractionDetailView attraction={detail} className="mx-auto w-full max-w-3xl" />
}

/** 页面元数据独立取数；失败与不存在都回退兜底标题，不拖垮整页。
 * 命中时返回裸标题，品牌后缀由根 layout 的 title.template 统一拼接。
 */
export async function generateMetadata({ params }: AttractionDetailPageProps): Promise<Metadata> {
  const { slug } = await params

  if (!SLUG_PATTERN.test(slug)) {
    return { title: FALLBACK_TITLE }
  }

  try {
    const detail = await getAttractionDetail(slug)

    return {
      title: detail.name,
      description: detail.summary,
    }
  } catch {
    return { title: FALLBACK_TITLE }
  }
}
