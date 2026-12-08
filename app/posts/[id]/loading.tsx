/** 详情页骨架：标题与正文区域先占位，避免数据到达时首屏跳动。 */
export default function PostDetailLoading() {
  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-6"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex flex-col gap-3">
        <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        <div className="h-9 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-5 w-40 animate-pulse rounded bg-muted" />
      </div>

      <div className="flex flex-col gap-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-4 w-full animate-pulse rounded bg-muted" />
        ))}
      </div>

      <span className="sr-only">正在加载攻略正文</span>
    </div>
  )
}
