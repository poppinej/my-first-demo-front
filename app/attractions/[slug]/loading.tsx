/** 详情页骨架：封面与文字区域先占位，避免数据到达时首屏跳动。 */
export default function AttractionDetailLoading() {
  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-6"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="h-4 w-28 animate-pulse rounded bg-muted" />
      <div className="aspect-[16/9] w-full animate-pulse rounded-xl bg-muted" />

      <div className="flex flex-col gap-3">
        <div className="h-4 w-32 animate-pulse rounded bg-muted" />
        <div className="h-9 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-5 w-2/3 animate-pulse rounded bg-muted" />
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-border p-6">
        <div className="h-5 w-24 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
      </div>

      <div className="flex flex-col gap-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-4 w-full animate-pulse rounded bg-muted" />
        ))}
      </div>

      <span className="sr-only">正在加载景点详情</span>
    </div>
  )
}
