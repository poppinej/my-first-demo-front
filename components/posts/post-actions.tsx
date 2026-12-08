'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { deletePost } from '@/lib/posts-client'

export interface PostActionsProps {
  postId: string
}

const BASE_BUTTON =
  'rounded-md border px-3 py-1.5 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

const LINK_CLASS = `${BASE_BUTTON} border-border text-foreground hover:bg-muted`
const DANGER_CLASS = `${BASE_BUTTON} border-destructive/40 text-destructive hover:bg-destructive/10`
const NEUTRAL_CLASS = `${BASE_BUTTON} border-border text-foreground hover:bg-muted`

/**
 * 作者操作区：编辑入口 + 两步删除确认。
 *
 * 第一次点击只展开内联确认区（不发请求），确认后才删除；成功后回到列表页。
 * 失败时展示响应体 `message`，停留在当前页，避免误以为已删除。
 */
export default function PostActions({ postId }: PostActionsProps) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleConfirm(): Promise<void> {
    // 提交期间按钮已禁用；这里再加一道闸，防止同一帧内的重复点击。
    if (pending) {
      return
    }

    setPending(true)
    setError('')

    try {
      const response = await deletePost(postId)

      if (response.ok) {
        router.push('/posts')
        router.refresh()

        return
      }

      const body = (await response.json().catch(() => null)) as { message?: string } | null

      setError(body?.message?.trim() || '删除失败，请稍后再试')
    } catch {
      setError('网络异常，请稍后再试')
    }

    setPending(false)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/posts/${postId}/edit`} className={LINK_CLASS}>
          编辑
        </Link>

        {confirming ? (
          <div
            role="group"
            aria-label="确认删除"
            className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/40 bg-card px-2 py-1"
          >
            <span className="text-sm">确定删除这篇攻略？</span>
            <button
              type="button"
              className={NEUTRAL_CLASS}
              onClick={() => {
                setConfirming(false)
                setError('')
              }}
            >
              取消
            </button>
            <button
              type="button"
              className={DANGER_CLASS}
              disabled={pending}
              onClick={handleConfirm}
            >
              {pending ? '删除中…' : '确认删除'}
            </button>
          </div>
        ) : (
          <button type="button" className={DANGER_CLASS} onClick={() => setConfirming(true)}>
            删除
          </button>
        )}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
