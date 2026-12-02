import { render, screen } from '@testing-library/react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

// Radix 的 ScrollArea 依赖 ResizeObserver，jsdom 未实现，这里给出最小替身。
beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('UI 基座组件', () => {
  it('button 渲染出按钮', () => {
    render(<Button>保存</Button>)

    expect(screen.getByRole('button', { name: '保存' })).toBeInTheDocument()
  })

  it('input 渲染出输入框', () => {
    render(<Input aria-label="关键词" />)

    expect(screen.getByLabelText('关键词')).toBeInTheDocument()
  })

  it('card 渲染出标题与内容', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>热门帖子</CardTitle>
        </CardHeader>
        <CardContent>内容</CardContent>
      </Card>,
    )

    expect(screen.getByText('热门帖子')).toBeInTheDocument()
    expect(screen.getByText('内容')).toBeInTheDocument()
  })

  it('skeleton 渲染出占位元素', () => {
    const { container } = render(<Skeleton />)

    expect(container.firstElementChild).not.toBeNull()
  })

  it('select 渲染出下拉触发器', () => {
    render(
      <Select>
        <SelectTrigger aria-label="城市">
          <SelectValue placeholder="选择城市" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="beijing">北京</SelectItem>
        </SelectContent>
      </Select>,
    )

    expect(screen.getByRole('combobox', { name: '城市' })).toBeInTheDocument()
  })

  it('scroll-area 渲染出容器且包含子内容', () => {
    render(
      <ScrollArea className="h-24">
        <div>列表</div>
      </ScrollArea>,
    )

    expect(screen.getByText('列表')).toBeInTheDocument()
  })

  it('textarea 渲染出多行输入框', () => {
    render(<Textarea aria-label="多行消息" />)

    expect(screen.getByLabelText('多行消息').tagName).toBe('TEXTAREA')
  })
})

describe('cn 类名合并', () => {
  it('合并多个类名', () => {
    expect(cn('px-2', 'text-sm')).toBe('px-2 text-sm')
  })

  it('冲突类按后者优先消解', () => {
    const merged = cn('px-2', 'px-4', 'text-sm')

    expect(merged).toContain('text-sm')
    expect(merged).toContain('px-4')
    expect(merged).not.toContain('px-2')
  })

  it('忽略条件假值', () => {
    expect(cn('a', false && 'b', undefined, 'c')).toBe('a c')
  })
})
