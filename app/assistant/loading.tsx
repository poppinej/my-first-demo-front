import { Skeleton } from '@/components/ui/skeleton'

/**
 * 助手页骨架：服务端读取最近会话期间呈现标题与对话区占位，避免数据到达时跳动。
 *
 * 只组合尺寸类，不写色值；骨架是装饰内容，读屏依赖 `sr-only` 的加载说明。
 */
export default function AssistantLoading() {
  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6"
      aria-busy="true"
      aria-live="polite"
      data-testid="assistant-loading"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-8 w-20" />
      </div>

      <div className="flex flex-col gap-3">
        <Skeleton className="h-16 w-3/5 self-end rounded-2xl" />
        <Skeleton className="h-24 w-4/5 self-start rounded-2xl" />
        <Skeleton className="h-14 w-1/2 self-end rounded-2xl" />
      </div>

      <div className="flex items-end gap-2">
        <Skeleton className="h-9 flex-1" />
        <Skeleton className="h-8 w-16" />
      </div>

      <span className="sr-only">正在加载对话</span>
    </div>
  )
}
