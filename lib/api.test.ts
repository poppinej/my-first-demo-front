import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  BACKEND_URL,
  getAttractionDetail,
  getAttractionList,
  getAttractions,
  getCityOptions,
  getComments,
  getHealth,
  getHotPosts,
  getInteractions,
  getOpsCards,
  getPostDetail,
  getPostList,
} from './api'

interface StubbedResponse {
  ok: boolean
  status: number
  json: () => Promise<unknown>
}

function stubJsonResponse(body: unknown, status = 200): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async (): Promise<StubbedResponse> => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('getHealth', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('成功时解包统一响应体并返回 data', async () => {
    const fetchMock = stubJsonResponse({
      code: 0,
      message: 'ok',
      data: { status: 'UP', app: 'learn-app', version: '0.0.1' },
    })

    await expect(getHealth()).resolves.toEqual({
      status: 'UP',
      app: 'learn-app',
      version: '0.0.1',
    })

    expect(fetchMock).toHaveBeenCalledWith(
      `${BACKEND_URL}/api/health`,
      expect.objectContaining({ cache: 'no-store' }),
    )
  })

  it('业务错误码抛出带 code 的 ApiError', async () => {
    stubJsonResponse({ code: 40400, message: '待办不存在', data: null })

    await expect(getHealth()).rejects.toMatchObject({
      name: 'ApiError',
      message: '待办不存在',
      code: 40400,
    })
  })

  it('网络不可达时给出可读错误', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed')
      }),
    )

    await expect(getHealth()).rejects.toMatchObject({
      message: '无法连接到后端服务',
    })
  })

  it('HTTP 错误带统一响应体时使用后端 message 与 code', async () => {
    stubJsonResponse({ code: 50000, message: '服务器错误', data: null }, 500)

    await expect(getHealth()).rejects.toMatchObject({
      name: 'ApiError',
      message: '服务器错误',
      code: 50000,
    })
  })

  it('HTTP 错误且响应不是 JSON 时报告状态码', async () => {
    const fetchMock = vi.fn(async (): Promise<StubbedResponse> => ({
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError('Unexpected token <')
      },
    }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getHealth()).rejects.toBeInstanceOf(ApiError)
    await expect(getHealth()).rejects.toMatchObject({ message: '请求失败（HTTP 502）' })
  })

  it('成功响应不是 JSON 时报告响应格式错误', async () => {
    const fetchMock = vi.fn(async (): Promise<StubbedResponse> => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token <')
      },
    }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getHealth()).rejects.toMatchObject({ message: '响应格式不正确' })
  })
})

describe('getOpsCards', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('解包统一响应体并请求精确路径，不携带筛选参数', async () => {
    const cards = [
      {
        id: 'spring',
        title: '春日踏青',
        imageUrl: '/ops/ops-card-spring.jpg',
        linkUrl: 'https://example.com/spring',
      },
    ]
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: cards })

    await expect(getOpsCards()).resolves.toEqual(cards)

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    const requestUrl = calls[0]?.[0] ?? ''
    expect(requestUrl).toBe(`${BACKEND_URL}/api/home/ops-cards`)
    expect(requestUrl).not.toContain('city')
    expect(requestUrl).not.toContain('topic')
  })
})

describe('getHotPosts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('解包统一响应体，并在参数存在时拼入查询串', async () => {
    const posts = [
      {
        id: 'p1',
        title: '成都火锅推荐',
        source: 'reddit',
        heatScore: 980,
        url: 'https://example.com/posts/p1',
      },
    ]
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: posts })

    await expect(getHotPosts({ city: 'chengdu', topic: 'food' })).resolves.toEqual(posts)

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    const requestUrl = calls[0]?.[0] ?? ''
    expect(requestUrl).toBe(`${BACKEND_URL}/api/home/hot-posts?city=chengdu&topic=food`)
  })

  it('无参数时不拼接空查询参数', async () => {
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: [] })

    await expect(getHotPosts()).resolves.toEqual([])

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    const requestUrl = calls[0]?.[0] ?? ''
    expect(requestUrl).toBe(`${BACKEND_URL}/api/home/hot-posts`)
    expect(requestUrl).not.toContain('city=')
    expect(requestUrl).not.toContain('topic=')
  })
})

describe('getAttractions', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('解包统一响应体，并在参数存在时拼入查询串', async () => {
    const attractions = [
      {
        id: 'forbidden-city-palace',
        name: '故宫博物院',
        imageUrl: '/attractions/attraction-1.jpg',
        rating: 4.9,
        url: 'https://example.com/attractions/forbidden-city-palace',
      },
    ]
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: attractions })

    await expect(getAttractions({ city: 'beijing', topic: 'history' })).resolves.toEqual(
      attractions,
    )

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    const requestUrl = calls[0]?.[0] ?? ''
    expect(requestUrl).toBe(`${BACKEND_URL}/api/home/attractions?city=beijing&topic=history`)
  })

  it('无参数时不拼接空查询参数', async () => {
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: [] })

    await expect(getAttractions()).resolves.toEqual([])

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    const requestUrl = calls[0]?.[0] ?? ''
    expect(requestUrl).toBe(`${BACKEND_URL}/api/home/attractions`)
    expect(requestUrl).not.toContain('city=')
    expect(requestUrl).not.toContain('topic=')
  })
})

describe('getAttractionList', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('解包统一响应体，页码与固定 size 拼入查询串', async () => {
    const page = { page: 2, size: 12, total: 13, hasMore: false, items: [] }
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: page })

    await expect(getAttractionList({ page: 2 })).resolves.toEqual(page)

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    const requestUrl = calls[0]?.[0] ?? ''
    expect(requestUrl).toBe(`${BACKEND_URL}/api/attractions?page=2&size=12`)
    expect(requestUrl).not.toContain('city=')
    expect(requestUrl).not.toContain('topic=')
  })

  it('筛选项存在时按 page、size、city、topic 顺序拼接', async () => {
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: null })

    await expect(
      getAttractionList({ page: 1, city: 'beijing', topic: 'city-walk' }),
    ).resolves.toBeNull()

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(
      `${BACKEND_URL}/api/attractions?page=1&size=12&city=beijing&topic=city-walk`,
    )
  })

  it('页码缺失或小于 1 时回退第 1 页', async () => {
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: null })

    await getAttractionList({ page: 0 })

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(`${BACKEND_URL}/api/attractions?page=1&size=12`)
  })

  it('业务错误码抛出带 code 的 ApiError', async () => {
    stubJsonResponse({ code: 40000, message: '必须在 1 到 50 之间', data: null })

    await expect(getAttractionList()).rejects.toMatchObject({
      name: 'ApiError',
      message: '必须在 1 到 50 之间',
      code: 40000,
    })
  })
})

describe('getCityOptions', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('解包统一响应体并请求城市选项端点', async () => {
    const cities = [{ slug: 'beijing', name: '北京' }]
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: cities })

    await expect(getCityOptions()).resolves.toEqual(cities)

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(`${BACKEND_URL}/api/cities`)
  })

  it('网络不可达时给出可读错误', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed')
      }),
    )

    await expect(getCityOptions()).rejects.toMatchObject({ message: '无法连接到后端服务' })
  })
})

describe('getAttractionDetail', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('按 slug 请求详情端点并解包统一响应体', async () => {
    const detail = {
      id: 'forbidden-city-palace',
      name: '故宫博物院',
      summary: '世界现存规模最大的古代宫殿建筑群。',
      description: '## 亮点',
      imageUrl: '/attractions/attraction-1.jpg',
      rating: 4.9,
      citySlug: 'beijing',
      cityName: '北京',
      topic: 'history',
      address: '北京市东城区景山前街4号',
      openingHours: '08:30-17:00',
      ticketPrice: '60 元',
      bookingUrl: 'https://example.com/attractions/forbidden-city-palace',
    }
    const fetchMock = stubJsonResponse({ code: 0, message: 'ok', data: detail })

    await expect(getAttractionDetail('forbidden-city-palace')).resolves.toEqual(detail)

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(`${BACKEND_URL}/api/attractions/forbidden-city-palace`)
  })

  it('景点不存在时抛出 code=40400 的 ApiError', async () => {
    stubJsonResponse({ code: 40400, message: '请求的资源不存在', data: null }, 404)

    await expect(getAttractionDetail('atlantis-palace')).rejects.toMatchObject({
      name: 'ApiError',
      message: '请求的资源不存在',
      code: 40400,
    })
  })
})

describe('getPostList', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('默认请求第 1 页且固定每页 12 条', async () => {
    const fetchMock = stubJsonResponse({
      code: 0,
      message: 'ok',
      data: {
        items: [
          {
            id: '42',
            title: '北京三日',
            coverImage: '',
            publishedAt: '2026-12-01T08:00:00Z',
            tags: ['food'],
            authorId: '7',
            commentCount: 2,
            upCount: 5,
            collectCount: 1,
          },
        ],
        total: 1,
        page: 1,
        size: 12,
        nextCursor: null,
        hasMore: false,
      },
    })

    const page = await getPostList()

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(`${BACKEND_URL}/api/posts?page=1&size=12`)
    expect(page.nextCursor).toBeNull()
    expect(page.hasMore).toBe(false)
    expect(page.items[0]).toMatchObject({ commentCount: 2, upCount: 5, collectCount: 1 })
  })

  it('带页码与标签时按同一次请求拼接，标签为空则不拼', async () => {
    const fetchMock = stubJsonResponse({
      code: 0,
      message: 'ok',
      data: {
        items: [],
        total: 13,
        page: 2,
        size: 12,
        nextCursor: null,
        hasMore: false,
      },
    })

    await getPostList({ page: 2, tag: 'city-walk' })
    await getPostList({ page: 0 })

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(`${BACKEND_URL}/api/posts?page=2&size=12&tag=city-walk`)
    expect(calls[1]?.[0]).toBe(`${BACKEND_URL}/api/posts?page=1&size=12`)
  })

  it('按排序与游标取下一页：游标模式不携带页码', async () => {
    const fetchMock = stubJsonResponse({
      code: 0,
      message: 'ok',
      data: { items: [], total: 0, page: 1, size: 12, nextCursor: null, hasMore: false },
    })

    await getPostList({ sort: 'upvotes', page: 2, tag: 'food' })
    await getPostList({ sort: 'latest', cursor: 'abc' })

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(`${BACKEND_URL}/api/posts?page=2&size=12&tag=food&sort=upvotes`)
    expect(calls[1]?.[0]).toBe(`${BACKEND_URL}/api/posts?size=12&sort=latest&cursor=abc`)
  })
})

describe('getInteractions', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('无凭证时请求互动快照且不携带 cookie 头', async () => {
    const fetchMock = stubJsonResponse({
      code: 0,
      message: 'ok',
      data: { upCount: 3, downCount: 1, collectCount: 2, userVote: '', userCollected: false },
    })

    await getInteractions('42')

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(`${BACKEND_URL}/api/posts/42/interactions`)
    expect(calls[0]?.[1]?.headers).toBeUndefined()
  })

  it('传入凭证时转发 cookie，用于读取本人投票与收藏状态', async () => {
    const fetchMock = stubJsonResponse({
      code: 0,
      message: 'ok',
      data: { upCount: 3, downCount: 1, collectCount: 2, userVote: 'up', userCollected: true },
    })

    await getInteractions('42', 'token-abc')

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(new Headers(calls[0]?.[1]?.headers).get('cookie')).toBe('auth_token=token-abc')
  })
})

describe('getComments', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('默认请求第 1 页且每页 20 条，无凭证时不带 cookie 头', async () => {
    const fetchMock = stubJsonResponse({
      code: 0,
      message: 'ok',
      data: { items: [], page: 1, size: 20, total: 0 },
    })

    await getComments('42')

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(`${BACKEND_URL}/api/posts/42/comments?page=1&size=20`)
    expect(calls[0]?.[1]?.headers).toBeUndefined()
  })

  it('传入页码与凭证时同时拼接查询串并转发 cookie', async () => {
    const fetchMock = stubJsonResponse({
      code: 0,
      message: 'ok',
      data: { items: [], page: 2, size: 20, total: 25 },
    })

    await getComments('42', 'token-abc', 2)

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(`${BACKEND_URL}/api/posts/42/comments?page=2&size=20`)
    expect(new Headers(calls[0]?.[1]?.headers).get('cookie')).toBe('auth_token=token-abc')
  })
})

describe('getPostDetail', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('无凭证时不携带 cookie 头', async () => {
    const fetchMock = stubJsonResponse({
      code: 0,
      message: 'ok',
      data: { id: '42', title: '北京三日', content: '# 第一天', status: 'published' },
    })

    await getPostDetail('42')

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[0]).toBe(`${BACKEND_URL}/api/posts/42`)
    expect(calls[0]?.[1]?.headers).toBeUndefined()
  })

  it('传入凭证时转发 cookie 且始终不走缓存', async () => {
    const fetchMock = stubJsonResponse({
      code: 0,
      message: 'ok',
      data: { id: '42', title: '草稿标题', content: '草稿正文', status: 'draft' },
    })

    await getPostDetail('42', 'token-abc')

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[1]).toMatchObject({ cache: 'no-store' })
    expect(new Headers(calls[0]?.[1]?.headers).get('cookie')).toBe('auth_token=token-abc')
  })
})
