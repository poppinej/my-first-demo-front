/**
 * 景点列表页骨架：标题、筛选条、卡片栅格都留占位，避免数据到达时跳动。
 */
export default function AttractionsLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      <div className="flex flex-col gap-2">
        <div className="h-9 w-40 animate-pulse rounded bg-muted" />
        <div className="h-4 w-64 animate-pulse rounded bg-muted" />
      </div>

      <div className="flex flex-col gap-3 md:flex-row">
        <div className="h-16 w-full animate-pulse rounded-md bg-muted md:w-56" />
        <div className="h-16 w-full animate-pulse rounded-md bg-muted md:w-56" />
        <div className="h-9 w-20 animate-pulse rounded-md bg-muted" />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="h-64 animate-pulse rounded-lg border border-border bg-muted"
          />
        ))}
      </div>

      <span className="sr-only">正在加载景点列表</span>
    </div>
  )
}
