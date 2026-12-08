import { Suspense } from 'react'

import { AccountBar } from '@/components/auth/account-bar'
import { LoginNotice } from '@/components/auth/login-notice'
import AiEntry from '@/components/home/ai-entry'
import CityTopicFilter from '@/components/home/city-topic-filter'
import { CITIES, TOPICS, isKnownValue } from '@/components/home/filter-options'
import Hero from '@/components/home/hero'
import HomeShell from '@/components/home/home-shell'
import HotPosts from '@/components/home/hot-posts'
import OpsCards from '@/components/home/ops-cards'
import PlatformNav from '@/components/home/platform-nav'
import TopAttractions from '@/components/home/top-attractions'
import { getCurrentUser } from '@/lib/session'

/** 取单值查询参数：数组取首项，空白字符串视为未提供，避免拼接空参数。 */
function pickParam(value: string | string[] | undefined): string | undefined {
  const first = Array.isArray(value) ? value[0] : value
  const trimmed = first?.trim()

  return trimmed ? trimmed : undefined
}

/**
 * 首页：wanderchina 产品首页骨架，HERO、平台导航、运营卡片、城市/主题筛选、热门帖子、热门景点
 * 与 AI 悬浮入口均已装配。URL 中的非法筛选值按未筛选处理，不透传给联动区块。
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string | string[]; topic?: string | string[] }>
}) {
  const params = await searchParams
  const cityParam = pickParam(params.city)
  const topicParam = pickParam(params.topic)
  const city = isKnownValue(cityParam, CITIES) ? cityParam : undefined
  const topic = isKnownValue(topicParam, TOPICS) ? topicParam : undefined
  const user = await getCurrentUser()

  return (
    <>
      <AccountBar user={user} nextPath="/" showPostsLink />

      <HomeShell
        hero={<Hero />}
        platformNav={<PlatformNav />}
        opsCards={<OpsCards />}
        cityTopicFilter={<CityTopicFilter selectedCity={city} selectedTopic={topic} />}
        hotPosts={<HotPosts city={city} topic={topic} />}
        topAttractions={<TopAttractions city={city} topic={topic} />}
      />

      {/* 登录成功提示读查询参数，必须包在 Suspense 里，避免整页退化为动态渲染阻塞。 */}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
        <Suspense fallback={null}>
          <LoginNotice />
        </Suspense>
      </div>

      <AiEntry />
    </>
  )
}
