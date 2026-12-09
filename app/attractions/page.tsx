import type { Metadata } from 'next'
import Link from 'next/link'

import AttractionFilters from '@/components/attractions/attraction-filters'
import AttractionGrid from '@/components/attractions/attraction-grid'
import AttractionPager from '@/components/attractions/attraction-pager'
import { RetryButton } from '@/components/retry-button'
import { getAttractionList, getCityOptions, type AttractionPage, type CityOption } from '@/lib/api'
import { attractionHref, isAttractionTopic } from '@/lib/attractions'

import { retryAttractions } from './actions'

export const metadata: Metadata = {
  title: '景点',
  description: '按城市与主题浏览中国各地景点，查看评分与精选介绍。',
}

export interface AttractionsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** 小写 kebab-case：与后端城市校验同源。 */
const CITY_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** 页码只接受 1–1000 的纯数字；上界防超大值触发后端 400。 */
const PAGE_PATTERN = /^\d{1,6}$/
const MAX_PAGE = 1000

/** 同名参数重复出现时只取第一个，避免把数组拼进请求。 */
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/** 页码只接受 1–1000 的纯数字；缺失、非纯数字或超界一律按第 1 页处理，不透传给后端。 */
function parsePage(value: string | string[] | undefined): number {
  const raw = first(value)
  const parsed = raw && PAGE_PATTERN.test(raw) ? Number(raw) : Number.NaN

  return Number.isInteger(parsed) && parsed >= 1 && parsed <= MAX_PAGE ? parsed : 1
}

/**
 * 景点列表页：公开可读，服务端直连后端取数。
 *
 * 城市合法值以 `GET /api/cities` 的选项清单为准，未知城市按未筛选处理且不透传
 * 后端；主题只接受固定四值。城市选项取不到时降级为仅主题筛选，列表请求失败
 * 进入错误态——空态意味着「确实没有景点」，与「取不到数据」必须区分。
 */
export default async function AttractionsPage({ searchParams }: AttractionsPageProps) {
  const params = await searchParams
  const page = parsePage(params.page)
  const topicRaw = first(params.topic)
  const topic = isAttractionTopic(topicRaw) ? topicRaw : undefined
  const cityRaw = first(params.city)
  const cityFormat = cityRaw && CITY_PATTERN.test(cityRaw) ? cityRaw : undefined

  let cityOptions: CityOption[] | null = null

  try {
    cityOptions = await getCityOptions()
  } catch {
    cityOptions = null
  }

  const city =
    cityFormat && cityOptions
      ? cityOptions.find((option) => option.slug === cityFormat)?.slug
      : undefined

  let data: AttractionPage | null = null
  let errorMessage = ''

  try {
    data = await getAttractionList({ page, city, topic })
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : '无法连接到后端服务'
  }

  if (!data) {
    return (
      <section
        role="alert"
        className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-card p-6"
      >
        <h1 className="text-xl font-semibold">景点列表暂时打不开</h1>
        <p className="text-sm text-muted-foreground">{errorMessage}</p>
        <RetryButton action={retryAttractions} label="重试" pendingLabel="重试中…" />
      </section>
    )
  }

  const hasFilters = Boolean(city || topic)
  // 越界页：后端如实返回真实 total 与空 items，不能与「确实没有景点」混为一谈
  const outOfRange = data.items.length === 0 && data.total > 0

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold md:text-4xl">全部景点</h1>
        <p className="text-sm text-muted-foreground">按城市与主题筛选，浏览已发布的景点。</p>
      </div>

      <AttractionFilters cities={cityOptions} selectedCity={city} selectedTopic={topic} />

      {outOfRange ? (
        <div className="flex flex-col items-start gap-2 rounded-lg border border-border bg-card p-6">
          <p className="text-sm text-muted-foreground">这一页没有更多景点了</p>
          <Link
            href={attractionHref({ city, topic })}
            className="rounded-sm text-sm text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            返回第 1 页
          </Link>
        </div>
      ) : data.items.length === 0 ? (
        <div className="flex flex-col items-start gap-2 rounded-lg border border-border bg-card p-6">
          <p className="text-sm text-muted-foreground">
            {hasFilters ? '没有符合条件的景点' : '还没有景点'}
          </p>
          {hasFilters ? (
            <Link
              href="/attractions"
              className="rounded-sm text-sm text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              清除筛选
            </Link>
          ) : null}
        </div>
      ) : (
        <AttractionGrid attractions={data.items} />
      )}

      {!outOfRange && (page > 1 || data.hasMore) ? (
        <AttractionPager page={page} hasMore={data.hasMore} city={city} topic={topic} />
      ) : null}
    </section>
  )
}
