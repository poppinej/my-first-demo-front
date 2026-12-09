/** 景点主题选项：`value` 与后端 `topic` 取值一一对应（kebab-case），`label` 为展示文案。 */
export interface AttractionTopicOption {
  value: string
  label: string
}

/** 主题固定四值：与后端 `AttractionTopic` 枚举的 code 保持一致。 */
export const ATTRACTION_TOPICS: AttractionTopicOption[] = [
  { value: 'history', label: '历史' },
  { value: 'nature', label: '自然' },
  { value: 'city-walk', label: '城市漫步' },
  { value: 'food', label: '美食' },
]

/** 判断取值是否属于固定主题清单；非法值按未筛选处理。 */
export function isAttractionTopic(value: string | undefined): value is string {
  return value !== undefined && ATTRACTION_TOPICS.some((option) => option.value === value)
}

/** 主题码转展示标签；未知码原样返回，避免展示空白。 */
export function attractionTopicLabel(value: string): string {
  return ATTRACTION_TOPICS.find((option) => option.value === value)?.label ?? value
}

export interface AttractionHrefOptions {
  page?: number
  city?: string
  topic?: string
}

/** 景点列表页链接：第 1 页省略 `page`，筛选参数按需拼接。 */
export function attractionHref({ page, city, topic }: AttractionHrefOptions = {}): string {
  const search = new URLSearchParams()

  if (page && page > 1) {
    search.set('page', String(page))
  }

  if (city) {
    search.set('city', city)
  }

  if (topic) {
    search.set('topic', topic)
  }

  const query = search.toString()

  return query ? `/attractions?${query}` : '/attractions'
}

/** 景点详情页链接：slug 即后端对外标识，不做额外编码。 */
export function attractionDetailHref(slug: string): string {
  return `/attractions/${slug}`
}
