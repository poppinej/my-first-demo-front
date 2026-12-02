import { AtSign, MessageSquare, Play } from 'lucide-react'
import type { ReactNode } from 'react'

/** 单个平台入口定义。 */
export interface PlatformEntry {
  /** 平台唯一标识，kebab-case */
  id: string
  /** 平台展示名 */
  name: string
  /** 平台图标节点；缺省时由组件渲染兜底占位图标 */
  icon?: ReactNode
  /** 平台外链，必须是合法 https:// URL */
  url: string
  /** 一句话简介 */
  description?: string
}

/** 通用图标（该版本 lucide 已移除品牌图标，使用语义近似）。 */
const ICON_SIZE = 24

/** 默认平台列表（占位名单，最终以产品定稿为准）。 */
export const PLATFORMS: PlatformEntry[] = [
  {
    id: 'youtube',
    name: 'YouTube',
    icon: <Play size={ICON_SIZE} aria-hidden />,
    url: 'https://www.youtube.com',
    description: '视频平台，创作者内容聚合',
  },
  {
    id: 'reddit',
    name: 'Reddit',
    icon: <MessageSquare size={ICON_SIZE} aria-hidden />,
    url: 'https://www.reddit.com',
    description: '社区讨论，真实旅行经验',
  },
  {
    id: 'x',
    name: 'X',
    icon: <AtSign size={ICON_SIZE} aria-hidden />,
    url: 'https://x.com',
    description: '实时动态，目的地见闻',
  },
]
