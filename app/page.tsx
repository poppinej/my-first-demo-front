import AiEntry from '@/components/home/ai-entry'
import Hero from '@/components/home/hero'
import HomeShell from '@/components/home/home-shell'
import HotPosts from '@/components/home/hot-posts'
import OpsCards from '@/components/home/ops-cards'
import PlatformNav from '@/components/home/platform-nav'
import TopAttractions from '@/components/home/top-attractions'

/** 取单值查询参数：数组取首项，空白字符串视为未提供，避免拼接空参数。 */
function pickParam(value: string | string[] | undefined): string | undefined {
  const first = Array.isArray(value) ? value[0] : value
  const trimmed = first?.trim()

  return trimmed ? trimmed : undefined
}

/**
 * 首页：wanderchina 产品首页骨架，HERO、平台导航、运营卡片、热门帖子、热门景点与 AI 悬浮入口已装配，
 * 其余区块由后续单元填充。
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string | string[]; topic?: string | string[] }>
}) {
  const params = await searchParams
  const city = pickParam(params.city)
  const topic = pickParam(params.topic)

  return (
    <>
      <HomeShell
        hero={<Hero />}
        platformNav={<PlatformNav />}
        opsCards={<OpsCards />}
        hotPosts={<HotPosts city={city} topic={topic} />}
        topAttractions={<TopAttractions city={city} topic={topic} />}
      />
      <AiEntry />
    </>
  )
}
