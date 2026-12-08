'use client'

import { useTransition } from 'react'

interface RetryButtonProps {
  action: () => Promise<void>
  /** 可访问名称与显示文案；默认沿用健康检查页的口径 */
  label?: string
  /** 执行中的文案 */
  pendingLabel?: string
}

/** 重新取数按钮：调用 Server Action 触发服务端重新渲染。 */
export function RetryButton({
  action,
  label = '重新检查',
  pendingLabel = '检查中…',
}: RetryButtonProps) {
  const [isPending, startTransition] = useTransition()

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          await action()
        })
      }}
      className="self-start rounded bg-blue-600 px-4 py-2 text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
    >
      {isPending ? pendingLabel : label}
    </button>
  )
}
