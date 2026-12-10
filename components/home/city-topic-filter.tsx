'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

import { ALL_VALUE, TOPICS, type FilterOption } from './filter-options'

/** 「全部」选项的展示标签，表示该维度未筛选。 */
const ALL_LABEL = '全部'

export interface CityTopicFilterProps {
  /** 城市选项；来自服务端城市真源，`null` 表示不可用并隐藏城市维度 */
  cities: FilterOption[] | null
  /** 主题选项；缺省使用内置清单 */
  topics?: FilterOption[]
  /** 当前选中的城市（由 URL searchParams 派生） */
  selectedCity?: string
  /** 当前选中的主题（由 URL searchParams 派生） */
  selectedTopic?: string
  /** 追加到根节点的样式类 */
  className?: string
}

/** 取选项标签；未选中或值不在清单内时展示「全部」。 */
function labelOf(value: string | undefined, options: FilterOption[]): string {
  return options.find((option) => option.value === value)?.label ?? ALL_LABEL
}

interface OptionSelectProps {
  label: string
  value: string | undefined
  options: FilterOption[]
  onChange: (value: string) => void
}

/** 单个维度的受控下拉：首项固定为「全部」。 */
function OptionSelect({ label, value, options, onChange }: OptionSelectProps) {
  return (
    <div className="flex-1 space-y-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      <Select value={value ?? ALL_VALUE} onValueChange={onChange}>
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue>{labelOf(value, options)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{ALL_LABEL}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/**
 * 首页城市/主题筛选器：URL 查询参数是唯一状态源，切换后交给 App Router 重新取数。
 * 仅热门帖子与热门景点跟随参数联动，其余区块不受影响；城市真源不可用时
 * 只渲染主题维度。
 */
export default function CityTopicFilter({
  cities,
  topics = TOPICS,
  selectedCity,
  selectedTopic,
  className,
}: CityTopicFilterProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  /** 复制当前查询参数，修改后导航；无参数时回到纯路径。 */
  const navigate = (mutate: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(searchParams.toString())
    mutate(params)
    const query = params.toString()

    router.push(query ? `${pathname}?${query}` : pathname)
  }

  const changeParam = (key: 'city' | 'topic') => (value: string) => {
    navigate((params) => {
      if (value === ALL_VALUE) {
        params.delete(key)
      } else {
        params.set(key, value)
      }
    })
  }

  const hasSelection = Boolean(selectedCity || selectedTopic)

  return (
    <div className={cn('flex flex-col gap-3 md:flex-row md:items-end', className)}>
      {cities ? (
        <OptionSelect
          label="城市"
          value={selectedCity}
          options={cities}
          onChange={changeParam('city')}
        />
      ) : null}
      <OptionSelect
        label="主题"
        value={selectedTopic}
        options={topics}
        onChange={changeParam('topic')}
      />
      <Button
        type="button"
        variant="outline"
        disabled={!hasSelection}
        className="md:shrink-0"
        onClick={() =>
          navigate((params) => {
            params.delete('city')
            params.delete('topic')
          })
        }
      >
        重置
      </Button>
    </div>
  )
}
