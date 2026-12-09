'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'

import type { PostInteraction } from '@/lib/api'
import { collectPost, readEnvelope, votePost, type VoteType } from '@/lib/interactions-client'

import BookmarkButton from './bookmark-button'
import VoteButtons from './vote-buttons'

export interface PostInteractionsProps {
  postId: string
  /** 服务端首屏取到的互动快照 */
  initial: PostInteraction
  isAuthenticated: boolean
}

type Action = 'vote' | 'collect'

const EXPIRED_MESSAGE = '登录已过期，请重新登录'
const NETWORK_MESSAGE = '网络异常，请稍后再试'

/** 本地预测「下一次点击」的结果：同票取消，异票改投。 */
function predictVote(snapshot: PostInteraction, type: VoteType): PostInteraction {
  const next: PostInteraction = { ...snapshot, userVote: type }
  const previous = snapshot.userVote

  const adjust = (side: VoteType, delta: number) => {
    const key = side === 'up' ? 'upCount' : 'downCount'

    next[key] = Math.max(0, next[key] + delta)
  }

  if (previous === 'up' || previous === 'down') {
    adjust(previous, -1)
  }

  if (previous === type) {
    next.userVote = ''
  } else {
    adjust(type, 1)
  }

  return next
}

/** 收藏是单值切换：形态翻转，计数同步增减。 */
function predictCollect(snapshot: PostInteraction): PostInteraction {
  const collected = !snapshot.userCollected

  return {
    ...snapshot,
    userCollected: collected,
    collectCount: Math.max(0, snapshot.collectCount + (collected ? 1 : -1)),
  }
}

/**
 * 互动区容器：唯一持有互动快照，先按预测改 UI，再用服务端返回值整体覆盖或回滚。
 *
 * 两个写端点共用一条 `commit` 路径，避免投票与收藏的错误处理各写一份。
 */
export default function PostInteractions({
  postId,
  initial,
  isAuthenticated,
}: PostInteractionsProps) {
  const router = useRouter()
  const [snapshot, setSnapshot] = useState(initial)
  const [pending, setPending] = useState<Action | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)
  const inFlight = useRef(false)

  const loginHref = `/login?next=${encodeURIComponent(`/posts/${postId}`)}`

  async function commit(
    action: Action,
    optimistic: PostInteraction,
    rollback: PostInteraction,
    send: () => Promise<Response>,
  ) {
    if (inFlight.current) {
      return
    }

    inFlight.current = true
    setPending(action)
    setError(null)
    setExpired(false)
    setSnapshot(optimistic)

    try {
      const response = await send()
      const body = await readEnvelope<PostInteraction>(response)

      if (!body || body.code !== 0 || !body.data) {
        setSnapshot(rollback)

        if (body?.code === 40100) {
          setExpired(true)
          setError(EXPIRED_MESSAGE)
        } else {
          setError(body?.message?.trim() || NETWORK_MESSAGE)
        }

        return
      }

      setSnapshot(body.data)
    } catch {
      setSnapshot(rollback)
      setError(NETWORK_MESSAGE)
    } finally {
      inFlight.current = false
      setPending(null)
    }
  }

  function handleVote(type: VoteType) {
    if (!isAuthenticated) {
      router.push(loginHref)
      return
    }

    void commit('vote', predictVote(snapshot, type), snapshot, () => votePost(postId, type))
  }

  function handleCollect() {
    if (!isAuthenticated) {
      router.push(loginHref)
      return
    }

    void commit('collect', predictCollect(snapshot), snapshot, () => collectPost(postId))
  }

  return (
    <section aria-label="互动" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <VoteButtons
          upCount={snapshot.upCount}
          downCount={snapshot.downCount}
          userVote={snapshot.userVote}
          pending={pending !== null}
          onVote={handleVote}
        />
        <BookmarkButton
          collected={snapshot.userCollected}
          count={snapshot.collectCount}
          pending={pending !== null}
          onToggle={handleCollect}
        />
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
          {expired ? (
            <>
              {' '}
              <Link
                href={loginHref}
                className="rounded-sm underline underline-offset-2 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                去登录
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
    </section>
  )
}
