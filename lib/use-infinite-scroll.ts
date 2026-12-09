import { useCallback, useEffect, useRef } from 'react'

export interface UseInfiniteScrollOptions {
  /** 没有更多、正在追加或上次追加失败时为 true：不再创建观察者 */
  disabled?: boolean
  /** 哨兵进入视口时调用；调用方负责去重（同一请求未完成时不要再发起） */
  onReachEnd: () => void
}

/**
 * 触底加载：把返回的 `ref` 挂到底部哨兵上，进入视口即调用 `onReachEnd`。
 *
 * 用 callback ref 而不是 `useEffect` + `ref.current`：`disabled` 变化时 React 会
 * 重新调用 ref（先 null 后节点），观察者随之断开重建，不需要额外的同步逻辑。
 * 旧浏览器或 jsdom 没有 `IntersectionObserver` 时静默降级——调用方本来就提供
 * 「加载更多」按钮作为等价入口。
 */
export function useInfiniteScroll<T extends Element>({
  disabled = false,
  onReachEnd,
}: UseInfiniteScrollOptions) {
  const callbackRef = useRef(onReachEnd)
  const observerRef = useRef<IntersectionObserver | null>(null)

  // 每次渲染刷新回调，避免把过期闭包包进观察者。
  useEffect(() => {
    callbackRef.current = onReachEnd
  })

  const sentinelRef = useCallback(
    (node: T | null) => {
      observerRef.current?.disconnect()
      observerRef.current = null

      if (!node || disabled || typeof IntersectionObserver === 'undefined') {
        return
      }

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            callbackRef.current()
          }
        },
        // 提前 200px 预取，滚到底时数据通常已经就位。
        { rootMargin: '200px' },
      )

      observer.observe(node)
      observerRef.current = observer
    },
    [disabled],
  )

  return sentinelRef
}
