/**
 * 列表页骨架：标题、排序 Tab、卡片栅格都留占位，避免数据到达时跳动。
 *
 * 底部分页条已随无限滚动退役：翻页入口在数据到达后由容器渲染，
 * 骨架阶段只呈现「内容还在路上」。
 */
export default function PostsLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <div className="h-8 w-40 animate-pulse rounded bg-muted" />
          <div className="h-4 w-20 animate-pulse rounded bg-muted" />
        </div>

        <div className="flex items-center gap-1">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="h-8 w-16 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="h-48 animate-pulse rounded-lg border border-border bg-muted"
          />
        ))}
      </div>

      <span className="sr-only">正在加载攻略列表</span>
    </div>
  )
}
