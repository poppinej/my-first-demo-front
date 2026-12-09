// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  collectPost,
  createComment,
  deleteComment,
  fetchComments,
  votePost,
} from './interactions-client'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('interactions-client', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('投票命中同源 /api/posts/{id}/vote 并提交 JSON 类型的票', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ code: 0, message: 'ok', data: { upCount: 1 } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await votePost('42', 'up')

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/posts/42/vote')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('content-type')).toBe('application/json')
    expect(JSON.parse(String(init.body))).toEqual({ type: 'up' })
  })

  it('收藏命中同源 /api/posts/{id}/collect，POST 且不带请求体', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ code: 0, message: 'ok', data: {} }))
    vi.stubGlobal('fetch', fetchMock)

    await collectPost('42')

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/posts/42/collect')
    expect(init.method).toBe('POST')
    expect(init.body).toBeUndefined()
  })

  it('顶层评论不带 parentCommentId 键', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ code: 0, message: 'ok', data: { id: 'c1' } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await createComment('42', { content: '写得很清楚' })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/posts/42/comments')
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ content: '写得很清楚' })
    expect(JSON.parse(String(init.body))).not.toHaveProperty('parentCommentId')
  })

  it('回复带上 parentCommentId', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ code: 0, message: 'ok', data: { id: 'c2' } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await createComment('42', { content: '同感', parentCommentId: 'c1' })

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toEqual({ content: '同感', parentCommentId: 'c1' })
  })

  it('加载更多命中同源评论端点并带上页码与每页条数', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ code: 0, message: 'ok', data: { items: [] } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await fetchComments('42', 2)

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/posts/42/comments?page=2&size=20')
    expect(init.method).toBeUndefined()
  })

  it('删除评论命中同源 /api/comments/{id} 并用 DELETE', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ code: 0, message: 'ok', data: null }))
    vi.stubGlobal('fetch', fetchMock)

    await deleteComment('c9')

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/comments/c9')
    expect(init.method).toBe('DELETE')
    expect(init.body).toBeUndefined()
  })
})
