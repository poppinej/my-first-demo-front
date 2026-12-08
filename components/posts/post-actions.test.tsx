import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  deletePost: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock('@/lib/posts-client', () => ({ deletePost: mocks.deletePost }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}))

import PostActions from './post-actions'

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('PostActions', () => {
  beforeEach(() => {
    mocks.deletePost.mockReset()
    mocks.push.mockReset()
    mocks.refresh.mockReset()
  })

  it('提供编辑入口', () => {
    render(<PostActions postId="42" />)

    expect(screen.getByRole('link', { name: '编辑' })).toHaveAttribute('href', '/posts/42/edit')
  })

  it('点删除只展开确认区，此时不发请求', () => {
    render(<PostActions postId="42" />)

    fireEvent.click(screen.getByRole('button', { name: '删除' }))

    expect(screen.getByRole('group', { name: '确认删除' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '取消' })).toBeInTheDocument()
    expect(mocks.deletePost).not.toHaveBeenCalled()
  })

  it('取消后确认区消失且不发请求', () => {
    render(<PostActions postId="42" />)

    fireEvent.click(screen.getByRole('button', { name: '删除' }))
    fireEvent.click(screen.getByRole('button', { name: '取消' }))

    expect(screen.queryByRole('button', { name: '确认删除' })).toBeNull()
    expect(mocks.deletePost).not.toHaveBeenCalled()
  })

  it('确认删除只发一次请求，成功后回到列表页', async () => {
    let resolveRequest: (response: Response) => void = () => {}
    mocks.deletePost.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveRequest = resolve
      }),
    )

    render(<PostActions postId="42" />)

    fireEvent.click(screen.getByRole('button', { name: '删除' }))
    fireEvent.click(screen.getByRole('button', { name: '确认删除' }))
    fireEvent.click(screen.getByRole('button', { name: '删除中…' }))

    expect(mocks.deletePost).toHaveBeenCalledTimes(1)

    resolveRequest(new Response(null, { status: 204 }))

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/posts'))
  })

  it('删除失败展示响应 message 且不跳转', async () => {
    mocks.deletePost.mockResolvedValue(
      jsonResponse({ code: 40301, message: '无权操作该帖子', data: null }, 403),
    )

    render(<PostActions postId="42" />)

    fireEvent.click(screen.getByRole('button', { name: '删除' }))
    fireEvent.click(screen.getByRole('button', { name: '确认删除' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('无权操作该帖子'))
    expect(mocks.push).not.toHaveBeenCalled()
  })
})
