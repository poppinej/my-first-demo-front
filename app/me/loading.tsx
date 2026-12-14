import { Skeleton } from '@/components/ui/skeleton'

/** 资料页骨架：页头与四组字段先占位，避免数据到达时布局跳动。 */
export default function MeLoading() {
  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6"
      aria-busy="true"
      aria-live="polite"
    >
      <Skeleton className="h-4 w-24" />

      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-56" />
      </div>

      <div className="flex flex-col gap-6 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <Skeleton className="size-24 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-3 w-40" />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-10" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-3 w-24" />
        </div>

        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-10" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-3 w-28" />
        </div>

        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-16" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-7 w-16 rounded-full" />
            ))}
          </div>
        </div>
      </div>

      <span className="sr-only">正在加载个人资料</span>
    </div>
  )
}
