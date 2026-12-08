import { AtSign, BookOpen, MessageSquare, Play } from 'lucide-react'
import type { ReactNode } from 'react'

interface PlatformEntryBase {
  /** 入口唯一标识，kebab-case */
  id: string
  /** 入口展示名 */
  name: string
  /** 入口图标节点；缺省时由组件渲染兜底占位图标 */
  icon?: ReactNode
  /** 一句话简介 */
  description?: string
}

/** 站外入口：整卡外链，在新标签页打开。 */
export interface ExternalPlatformEntry extends PlatformEntryBase {
  kind: 'external'
  /** 必须为合法 https:// URL */
  url: string
}

/** 站内入口：同标签站内导航。 */
export interface InternalPlatformEntry extends PlatformEntryBase {
  kind: 'internal'
  /** 站内路径，以 / 开头 */
  path: string
}

export type PlatformEntry = ExternalPlatformEntry | InternalPlatformEntry

/** 通用图标（该版本 lucide 已移除品牌图标，使用语义近似）。 */
const ICON_SIZE = 24

/**
 * 默认入口列表：一张站内攻略入口 + 三个外链内容平台。
 *
 * 站内入口排第一：首页的首要动作是把用户带进站内内容，而不是立刻送出去。
 */
export const PLATFORMS: PlatformEntry[] = [
  {
    kind: 'internal',
    id: 'posts',
    name: '社区攻略',
    icon: <BookOpen size={ICON_SIZE} aria-hidden />,
    path: '/posts',
    description: '站内长文，真实行程与经验',
  },
  {
    kind: 'external',
    id: 'youtube',
    name: 'YouTube',
    icon: <Play size={ICON_SIZE} aria-hidden />,
    url: 'https://www.youtube.com',
    description: '视频平台，创作者内容聚合',
  },
  {
    kind: 'external',
    id: 'reddit',
    name: 'Reddit',
    icon: <MessageSquare size={ICON_SIZE} aria-hidden />,
    url: 'https://www.reddit.com',
    description: '社区讨论，真实旅行经验',
  },
  {
    kind: 'external',
    id: 'x',
    name: 'X',
    icon: <AtSign size={ICON_SIZE} aria-hidden />,
    url: 'https://x.com',
    description: '实时动态，目的地见闻',
  },
]
