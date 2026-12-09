import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  votePost: vi.fn(),
  collectPost: vi.fn(),
  push: vi.fn(),
}))

vi.mock('@/lib/interactions-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/interactions-client')>()

  return { ...actual, votePost: mocks.votePost, collectPost: mocks.collectPost }
})

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }))

import type { PostInteraction } from '@/lib/api'

import PostInteractions from './post-interactions'

const SNAPSHOT: PostInteraction = {
  upCount: 3,
  downCount: 1,
  collectCount: 2,
  userVote: '',
  userCollected: false,
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => {}

  return {
    promise: new Promise<T>((done) => {
      resolve = done
    }),
    resolve: (value) => resolve(value),
  }
}

describe('PostInteractions', () => {
  beforeEach(() => {
    mocks.votePost.mockReset()
    mocks.collectPost.mockReset()
    mocks.push.mockReset()
  })

  it('点击赞后请求返回前就已完成高亮与计数', async () => {
    const pending = deferred<Response>()
    mocks.votePost.mockReturnValue(pending.promise)

    render(<PostInteractions postId="42" initial={SNAPSHOT} isAuthenticated />)

    fireEvent.click(screen.getByRole('button', { name: '赞 3' }))

    expect(screen.getByRole('button', { name: '赞 4' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '踩 1' })).toBeDisabled()

    pending.resolve(
      jsonResponse({
        code: 0,
        message: 'ok',
        data: { ...SNAPSHOT, upCount: 4, userVote: 'up' },
      }),
    )

    await waitFor(() => expect(screen.getByRole('button', { name: '赞 4' })).toBeEnabled())
  })

  it('请求失败时回滚按钮与计数并展示响应 message', async () => {
    mocks.votePost.mockResolvedValue(
      jsonResponse({ code: 50000, message: '服务器错误', data: null }, 500),
    )

    render(<PostInteractions postId="42" initial={SNAPSHOT} isAuthenticated />)

    fireEvent.click(screen.getByRole('button', { name: '赞 3' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('服务器错误'))

    expect(screen.getByRole('button', { name: '赞 3' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('成功时以服务端返回的计数覆盖本地预测', async () => {
    mocks.votePost.mockResolvedValue(
      jsonResponse({
        code: 0,
        message: 'ok',
        data: {
          upCount: 10,
          downCount: 2,
          collectCount: 5,
          userVote: 'up',
          userCollected: true,
        },
      }),
    )

    render(<PostInteractions postId="42" initial={SNAPSHOT} isAuthenticated />)

    fireEvent.click(screen.getByRole('button', { name: '赞 3' }))

    await waitFor(() => expect(screen.getByRole('button', { name: '赞 10' })).toBeInTheDocument())
    expect(screen.getByRole('button', { name: '取消收藏' })).toBeInTheDocument()
  })

  it('请求在途时再点击不产生第二个请求', () => {
    const pending = deferred<Response>()
    mocks.votePost.mockReturnValue(pending.promise)

    render(<PostInteractions postId="42" initial={SNAPSHOT} isAuthenticated />)

    fireEvent.click(screen.getByRole('button', { name: '赞 3' }))
    fireEvent.click(screen.getByRole('button', { name: '踩 1' }))

    expect(mocks.votePost).toHaveBeenCalledTimes(1)
  })

  it('凭证失效时提示重新登录并给出登录入口', async () => {
    mocks.votePost.mockResolvedValue(
      jsonResponse({ code: 40100, message: '凭证已失效', data: null }, 401),
    )

    render(<PostInteractions postId="42" initial={SNAPSHOT} isAuthenticated />)

    fireEvent.click(screen.getByRole('button', { name: '赞 3' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('登录已过期'))
    expect(screen.getByRole('link', { name: '去登录' })).toHaveAttribute(
      'href',
      '/login?next=%2Fposts%2F42',
    )
  })

  it('匿名点击投票跳登录并携带回跳地址，不发请求', () => {
    render(<PostInteractions postId="42" initial={SNAPSHOT} isAuthenticated={false} />)

    fireEvent.click(screen.getByRole('button', { name: '赞 3' }))

    expect(mocks.push).toHaveBeenCalledWith('/login?next=%2Fposts%2F42')
    expect(mocks.votePost).not.toHaveBeenCalled()
  })

  it('收藏点击后立即切换形态与计数，失败回滚', async () => {
    const pending = deferred<Response>()
    mocks.collectPost.mockReturnValue(pending.promise)

    render(<PostInteractions postId="42" initial={SNAPSHOT} isAuthenticated />)

    fireEvent.click(screen.getByRole('button', { name: '收藏' }))

    expect(screen.getByRole('button', { name: '取消收藏' })).toHaveTextContent('3')

    pending.resolve(jsonResponse({ code: 40300, message: '账号未验证', data: null }, 403))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('账号未验证'))
    expect(screen.getByRole('button', { name: '收藏' })).toHaveTextContent('2')
  })
})
