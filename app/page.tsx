import AiEntry from '@/components/home/ai-entry'
import Hero from '@/components/home/hero'
import HomeShell from '@/components/home/home-shell'
import PlatformNav from '@/components/home/platform-nav'

/** 首页：wanderchina 产品首页骨架，HERO、平台导航与 AI 悬浮入口已装配，其余区块由后续单元填充。 */
export default function HomePage() {
  return (
    <>
      <HomeShell hero={<Hero />} platformNav={<PlatformNav />} />
      <AiEntry />
    </>
  )
}
