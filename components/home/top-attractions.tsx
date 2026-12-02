import { getAttractions, type AttractionSummary } from '@/lib/api'

import TopAttractionsView from './top-attractions-view'

export interface TopAttractionsProps {
  /** 城市筛选标识，为空时不携带该参数 */
  city?: string
  /** 主题筛选标识，为空时不携带该参数 */
  topic?: string
}

/**
 * 首页热门景点区块：服务端取数，空数据或请求失败时展示空态。
 *
 * 区块级降级：请求失败不进入错误页，也不影响首页其余区块。
 */
export default async function TopAttractions({ city, topic }: TopAttractionsProps) {
  let attractions: AttractionSummary[]

  try {
    attractions = await getAttractions({ city, topic })
  } catch {
    attractions = []
  }

  return <TopAttractionsView attractions={attractions} />
}
