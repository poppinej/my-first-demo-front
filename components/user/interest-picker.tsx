'use client'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * 兴趣标签选项：存储值固定为后端枚举，中文名只用于展示，不参与提交。
 *
 * 顺序即后端响应顺序，选中项按用户选择顺序提交，展示始终按本数组重排。
 */
export const INTEREST_OPTIONS = [
  { value: 'food', label: '美食' },
  { value: 'history', label: '历史' },
  { value: 'nature', label: '自然' },
  { value: 'city-walk', label: '城市漫步' },
  { value: 'shopping', label: '购物' },
  { value: 'nightlife', label: '夜生活' },
] as const

/** 兴趣标签上限：与后端校验口径一致。 */
export const INTEREST_MAX_COUNT = 5

export interface InterestPickerProps {
  id: string
  value: string[]
  onChange: (interests: string[]) => void
  /** 关联外部错误文本（服务端字段错误） */
  describedBy?: string
  className?: string
}

/**
 * 兴趣选择：6 个固定标签、最多选 5 个。
 *
 * 用 `Button` 的 `aria-pressed` 表达选中态，不新增 `ui/checkbox` 原子组件；
 * 达到上限时未选中项禁用且不可聚焦，禁用原因写在组说明里，不只靠颜色。
 *
 * 字段错误通过 `describedBy` 关联到 `role="alert"` 错误文本：`aria-invalid` 不是
 * `group` 角色支持的属性（jsx-a11y 会报错），因此这里用描述关联而不是非法标记。
 */
export function InterestPicker({
  id,
  value,
  onChange,
  describedBy,
  className,
}: InterestPickerProps) {
  const labelId = `${id}-label`
  const hintId = `${id}-hint`
  const countId = `${id}-count`
  const atLimit = value.length >= INTEREST_MAX_COUNT
  const describedByIds = [describedBy, hintId, countId].filter(Boolean).join(' ')

  function toggle(topic: string): void {
    if (value.includes(topic)) {
      onChange(value.filter((item) => item !== topic))
      return
    }

    if (atLimit) {
      return
    }

    onChange([...value, topic])
  }

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={describedByIds}
      className={cn('flex flex-col gap-2', className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span id={labelId} className="text-sm font-medium">
          兴趣标签
        </span>
        <span id={countId} className="text-xs text-muted-foreground">
          {`已选 ${value.length} / ${INTEREST_MAX_COUNT}`}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {INTEREST_OPTIONS.map(({ value: topic, label }) => {
          const selected = value.includes(topic)

          return (
            <Button
              key={topic}
              type="button"
              size="sm"
              variant={selected ? 'default' : 'outline'}
              aria-pressed={selected}
              disabled={!selected && atLimit}
              onClick={() => toggle(topic)}
              className="rounded-full"
            >
              {label}
            </Button>
          )
        })}
      </div>

      <p id={hintId} className="text-xs text-muted-foreground">
        {atLimit ? '已达上限，取消一个后可再选' : `最多选择 ${INTEREST_MAX_COUNT} 个`}
      </p>
    </div>
  )
}
