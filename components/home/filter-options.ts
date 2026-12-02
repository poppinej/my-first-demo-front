/** 筛选选项：value 写入 URL 查询参数（kebab-case），label 为展示标签。 */
export interface FilterOption {
  value: string
  label: string
}

/** 城市选项（占位清单，待产品定稿）。 */
export const CITIES: FilterOption[] = [
  { value: 'beijing', label: '北京' },
  { value: 'shanghai', label: '上海' },
  { value: 'chengdu', label: '成都' },
  { value: 'xian', label: '西安' },
]

/** 主题选项（占位清单，待产品定稿）。 */
export const TOPICS: FilterOption[] = [
  { value: 'food', label: '美食' },
  { value: 'history', label: '历史' },
  { value: 'nature', label: '自然' },
  { value: 'city-walk', label: '城市漫步' },
]

/** Select 的「全部」哨兵值：Radix Select 不允许空字符串作为选项值。 */
export const ALL_VALUE = 'all'

/** 判断 URL 参数值是否属于给定选项清单；未提供或不在清单内均视为非法。 */
export function isKnownValue(value: string | undefined, options: FilterOption[]): value is string {
  return value !== undefined && options.some((option) => option.value === value)
}
