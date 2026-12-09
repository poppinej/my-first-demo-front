// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { readEnvelope } from './interactions-client'
import { createPost, deletePost, fetchPostPage, updatePost } from './posts-client'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('posts-client', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('创建命中同源 /api/posts 并带 JSON 内容类型', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ code: 0, message: 'ok', data: { id: '9' } }))
    vi.stubGlobal('fetch', fetchMock)

    await createPost({ title: '北京三日', content: '# 第一天', status: 'draft' })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/posts')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('content-type')).toBe('application/json')
    expect(JSON.parse(String(init.body))).toMatchObject({ title: '北京三日', status: 'draft' })
  })

  it('编辑命中同源 /api/posts/{id} 并用 PATCH，清空封面传 null', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ code: 0, message: 'ok', data: { id: '9' } }))
    vi.stubGlobal('fetch', fetchMock)

    await updatePost('9', { title: '改过的标题', coverImage: null })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/posts/9')
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(String(init.body))).toEqual({ title: '改过的标题', coverImage: null })
  })

  it('删除命中同源 /api/posts/{id} 并用 DELETE，不带请求体', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ code: 0, message: 'ok', data: null }))
    vi.stubGlobal('fetch', fetchMock)

    await deletePost('9')

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/posts/9')
    expect(init.method).toBe('DELETE')
    expect(init.body).toBeUndefined()
  })

  it('列表分页命中同源 /api/posts：游标模式不带页码，计数排序带页码', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        code: 0,
        message: 'ok',
        data: { items: [], total: 0, page: 1, size: 12, nextCursor: null, hasMore: false },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await fetchPostPage({ sort: 'latest', cursor: 'abc' })
    await fetchPostPage({ sort: 'upvotes', page: 2, tag: 'food' })

    const [cursorUrl] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    const [pageUrl] = fetchMock.mock.calls[1] as unknown as [string, RequestInit]

    expect(cursorUrl).toBe('/api/posts?size=12&sort=latest&cursor=abc')
    expect(pageUrl).toBe('/api/posts?page=2&size=12&tag=food&sort=upvotes')
  })

  it('列表分页的信封可被 readEnvelope 解包', async () => {
    const payload = {
      code: 0,
      message: 'ok',
      data: { items: [], total: 0, page: 1, size: 12, nextCursor: 'next', hasMore: true },
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(payload)),
    )

    const body = await readEnvelope<{ nextCursor: string | null; hasMore: boolean }>(
      await fetchPostPage({ sort: 'latest' }),
    )

    expect(body).toMatchObject({ code: 0, data: { nextCursor: 'next', hasMore: true } })
  })

  it('401 时先续期再重放原写请求一次', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ code: 40100, message: '凭证已失效', data: null }, 401))
      .mockResolvedValueOnce(jsonResponse({ code: 0, message: '续期成功', data: null }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, message: 'ok', data: { id: '9' } }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await createPost({ title: '北京三日', content: '# 第一天' })

    expect(fetchMock).toHaveBeenCalledTimes(3)
    const [firstUrl] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    const [refreshUrl, refreshInit] = fetchMock.mock.calls[1] as unknown as [string, RequestInit]
    const [replayUrl, replayInit] = fetchMock.mock.calls[2] as unknown as [string, RequestInit]

    expect(firstUrl).toBe('/api/posts')
    expect(refreshUrl).toBe('/api/auth/refresh')
    expect(refreshInit.method).toBe('POST')
    expect(replayUrl).toBe('/api/posts')
    expect(replayInit.method).toBe('POST')
    await expect(response.json()).resolves.toMatchObject({ code: 0 })
  })

  it('续期失败时原样返回首个 401，不形成循环', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ code: 40100, message: '凭证已失效', data: null }, 401))
      .mockResolvedValueOnce(jsonResponse({ code: 40100, message: '无法续期', data: null }, 401))
    vi.stubGlobal('fetch', fetchMock)

    const response = await createPost({ title: '北京三日', content: '# 第一天' })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(response.status).toBe(401)
  })
})
