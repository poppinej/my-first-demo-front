import { getOpsCards, type OpsCard } from '@/lib/api'

import OpsCardsView from './ops-cards-view'

/**
 * 首页运营卡片区块：服务端取数，空数据或请求失败时返回 null（插槽无可见内容）。
 *
 * 区块级降级：单个数据单元失败不影响首页其余区块，也不进入错误页。
 */
export default async function OpsCards() {
  let cards: OpsCard[]

  try {
    cards = await getOpsCards()
  } catch {
    return null
  }

  if (cards.length === 0) {
    return null
  }

  return <OpsCardsView cards={cards} />
}
