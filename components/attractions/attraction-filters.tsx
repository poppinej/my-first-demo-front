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
import type { CityOption } from '@/lib/api'
import { ATTRACTION_TOPICS, type AttractionTopicOption } from '@/lib/attractions'
import { cn } from '@/lib/utils'

/** 「全部」选项的展示标签，表示该维度未筛选。 */
const ALL_LABEL = '全部'

/** Radix Select 不允许空字符串作为选项值，「全部」用哨兵值。 */
const ALL_VALUE = 'all'

export interface AttractionFiltersProps {
  /** 城市选项；`null` 表示选项接口不可用，隐藏城市维度 */
  cities: CityOption[] | null
  /** 当前选中的城市（由 URL searchParams 派生并经选项清单校验） */
  selectedCity?: string
  /** 当前选中的主题（由 URL searchParams 派生） */
  selectedTopic?: string
  /** 追加到根节点的样式类 */
  className?: string
}

/** 取选项标签；未选中或值不在清单内时展示「全部」。 */
function labelOf(value: string | undefined, options: AttractionTopicOption[]): string {
  return options.find((option) => option.value === value)?.label ?? ALL_LABEL
}

interface OptionSelectProps {
  label: string
  value: string | undefined
  options: AttractionTopicOption[]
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
 * 景点列表筛选器：URL 查询参数是唯一状态源，切换后交给 App Router 重新取数。
 *
 * 城市选项来自 `GET /api/cities`（由服务端组件传入）；任何筛选变更都清掉
 * `page`——筛选条件变化后停留在旧页码会落入空页。城市接口不可用时只保留主题维度。
 */
export default function AttractionFilters({
  cities,
  selectedCity,
  selectedTopic,
  className,
}: AttractionFiltersProps) {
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

      params.delete('page')
    })
  }

  const cityOptions = cities?.map((city) => ({ value: city.slug, label: city.name }))
  const hasSelection = Boolean(selectedCity || selectedTopic)

  return (
    <div className={cn('flex flex-col gap-3 md:flex-row md:items-end', className)}>
      {cityOptions ? (
        <OptionSelect
          label="城市"
          value={selectedCity}
          options={cityOptions}
          onChange={changeParam('city')}
        />
      ) : null}
      <OptionSelect
        label="主题"
        value={selectedTopic}
        options={ATTRACTION_TOPICS}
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
            params.delete('page')
          })
        }
      >
        重置
      </Button>
    </div>
  )
}
